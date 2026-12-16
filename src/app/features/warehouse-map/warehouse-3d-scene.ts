import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
    WarehouseElement,
    WarehouseElementType,
    WarehouseFloorPlan,
    calculateOccupancyPct,
    canPlaceElement
} from '../../core/services/warehouse-layout.service';

export type CameraPreset = 'iso' | 'top' | 'front';

export interface SceneRenderState {
    plan: WarehouseFloorPlan;
    floorIndex: number;
    selectedId: string | null;
    matchedIds: Set<string>;
    showHeatmap: boolean;
    designMode: boolean;
    placementSpec: { w: number; h: number; type: WarehouseElementType; ignoreId?: string } | null;
}

export interface SceneCallbacks {
    onSelectElement: (elementId: string | null) => void;
    onFloorCellClick: (x: number, y: number) => void;
}

const CELL = 1.6; // 1 grid cell = 1.6 world units

export class Warehouse3DScene {
    private renderer: THREE.WebGLRenderer | null = null;
    private scene: THREE.Scene | null = null;
    private camera: THREE.PerspectiveCamera | null = null;
    private controls: OrbitControls | null = null;
    private resizeObserver: ResizeObserver | null = null;
    private animId = 0;

    private worldGroup = new THREE.Group();
    private elementsGroup = new THREE.Group();
    private ghostGroup = new THREE.Group();
    private beaconsGroup = new THREE.Group();

    private floorPlane: THREE.Mesh | null = null;
    private pickables: THREE.Object3D[] = [];
    private raycaster = new THREE.Raycaster();
    private pointer = new THREE.Vector2();
    private pointerDownPos = { x: 0, y: 0 };

    private currentState: SceneRenderState | null = null;
    private ghostMesh: THREE.Mesh | null = null;
    private ghostValidMat = new THREE.MeshStandardMaterial({ color: 0x84cc16, transparent: true, opacity: 0.48, roughness: 0.4 });
    private ghostInvalidMat = new THREE.MeshStandardMaterial({ color: 0xef4444, transparent: true, opacity: 0.5, roughness: 0.4 });

    // Smooth camera focus animation
    private targetCamPos: THREE.Vector3 | null = null;
    private targetLookAt: THREE.Vector3 | null = null;
    private clock = new THREE.Clock();

    // Shared reusable architectural materials
    private readonly matConcrete = new THREE.MeshStandardMaterial({ color: 0xd9dee5, roughness: 0.88, metalness: 0.04 });
    private readonly matPlinth = new THREE.MeshStandardMaterial({ color: 0xb7c0cc, roughness: 0.9, metalness: 0.05 });
    private readonly matWall = new THREE.MeshStandardMaterial({ color: 0xe7ecf2, roughness: 0.85, metalness: 0.02 });
    private readonly matWallTrim = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.55, metalness: 0.15 });
    private readonly matDoor = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45, metalness: 0.45 });
    private readonly matUpright = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.42, metalness: 0.55 });
    private readonly matBeam = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.45, metalness: 0.35 });
    private readonly matDeck = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7, metalness: 0.2 });
    private readonly matWood = new THREE.MeshStandardMaterial({ color: 0xb88b58, roughness: 0.9, metalness: 0.02 });
    private readonly matBox1 = new THREE.MeshStandardMaterial({ color: 0xc99c68, roughness: 0.88, metalness: 0.02 });
    private readonly matBox2 = new THREE.MeshStandardMaterial({ color: 0xb78852, roughness: 0.9, metalness: 0.02 });
    private readonly matBox3 = new THREE.MeshStandardMaterial({ color: 0xd8b182, roughness: 0.85, metalness: 0.02 });
    private readonly matTape = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65, metalness: 0.05 });
    private readonly matColdWall = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.35, metalness: 0.15 });
    private readonly matColdGlass = new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.42, roughness: 0.15, metalness: 0.25 });
    private readonly matSecureFrame = new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.4, metalness: 0.5 });
    private readonly matSecureGlass = new THREE.MeshStandardMaterial({ color: 0xa855f7, transparent: true, opacity: 0.26, roughness: 0.2, metalness: 0.3 });
    private readonly matGreenZone = new THREE.MeshStandardMaterial({ color: 0x4e956a, roughness: 0.75, metalness: 0.05 });
    private readonly matLimeZone = new THREE.MeshStandardMaterial({ color: 0x84cc16, roughness: 0.6, metalness: 0.1 });
    private readonly matForkBody = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.4, metalness: 0.25 });
    private readonly matDarkSteel = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.5 });
    private readonly matTruckWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.1 });

    constructor(private container: HTMLElement, private callbacks: SceneCallbacks) {
        this.init();
    }

    private init(): void {
        try {
            const width = Math.max(this.container.clientWidth, 400);
            const height = Math.max(this.container.clientHeight, 360);

            const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
            renderer.setSize(width, height);
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            renderer.shadowMap.enabled = true;
            renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            renderer.toneMapping = THREE.ACESFilmicToneMapping;
            renderer.toneMappingExposure = 1.08;
            this.container.innerHTML = '';
            this.container.appendChild(renderer.domElement);
            this.renderer = renderer;

            const scene = new THREE.Scene();
            scene.background = new THREE.Color(0x1b2d42); // Clean architectural blueprint navy like reference image 1
            scene.fog = new THREE.Fog(0x1b2d42, 42, 85);
            this.scene = scene;

            const camera = new THREE.PerspectiveCamera(38, width / height, 0.5, 160);
            camera.position.set(19, 17, 22);
            this.camera = camera;

            const controls = new OrbitControls(camera, renderer.domElement);
            controls.enableDamping = true;
            controls.dampingFactor = 0.08;
            controls.maxPolarAngle = Math.PI / 2.08;
            controls.minPolarAngle = 0.15;
            controls.minDistance = 8;
            controls.maxDistance = 48;
            controls.target.set(0, 0.8, 0);
            this.controls = controls;

            // Studio architectural lighting
            const hemi = new THREE.HemisphereLight(0xf0f7ff, 0x334155, 0.95);
            scene.add(hemi);

            const dir = new THREE.DirectionalLight(0xfffaf0, 1.35);
            dir.position.set(16, 28, 18);
            dir.castShadow = true;
            dir.shadow.mapSize.width = 2048;
            dir.shadow.mapSize.height = 2048;
            dir.shadow.camera.near = 4;
            dir.shadow.camera.far = 70;
            const d = 22;
            dir.shadow.camera.left = -d;
            dir.shadow.camera.right = d;
            dir.shadow.camera.top = d;
            dir.shadow.camera.bottom = -d;
            dir.shadow.bias = -0.0005;
            scene.add(dir);

            const fill = new THREE.DirectionalLight(0x93c5fd, 0.42);
            fill.position.set(-18, 12, -14);
            scene.add(fill);

            scene.add(this.worldGroup);
            scene.add(this.elementsGroup);
            scene.add(this.ghostGroup);
            scene.add(this.beaconsGroup);

            // Pointer listeners
            const dom = renderer.domElement;
            dom.addEventListener('pointerdown', this.onPointerDown);
            dom.addEventListener('pointermove', this.onPointerMove);
            dom.addEventListener('pointerup', this.onPointerUp);

            if (typeof ResizeObserver !== 'undefined') {
                this.resizeObserver = new ResizeObserver(() => this.handleResize());
                this.resizeObserver.observe(this.container);
            }

            this.animate();
        } catch {
            // Headless / WebGL unavailable fallback
            this.renderer = null;
        }
    }

    private handleResize(): void {
        if (!this.renderer || !this.camera) return;
        const w = Math.max(this.container.clientWidth, 320);
        const h = Math.max(this.container.clientHeight, 320);
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h);
    }

    private animate = (): void => {
        this.animId = requestAnimationFrame(this.animate);
        if (!this.renderer || !this.scene || !this.camera || !this.controls) return;

        const elapsed = this.clock.getElapsedTime();

        // Gently bob target search beacons
        for (const child of this.beaconsGroup.children) {
            const baseY = (child.userData['baseY'] as number) ?? 3.6;
            child.position.y = baseY + Math.sin(elapsed * 3.4) * 0.22;
        }

        // Smooth camera glide when focusing a searched rack or preset
        if (this.targetCamPos && this.targetLookAt) {
            this.camera.position.lerp(this.targetCamPos, 0.08);
            this.controls.target.lerp(this.targetLookAt, 0.08);
            if (
                this.camera.position.distanceTo(this.targetCamPos) < 0.15 &&
                this.controls.target.distanceTo(this.targetLookAt) < 0.15
            ) {
                this.targetCamPos = null;
                this.targetLookAt = null;
            }
        }

        this.controls.update();
        this.renderer.render(this.scene, this.camera);
    };

    /** Updates the 3D warehouse architectural diorama from the current state */
    update(state: SceneRenderState): void {
        this.currentState = state;
        if (!this.scene) return;

        this.clearGroup(this.worldGroup);
        this.clearGroup(this.elementsGroup);
        this.clearGroup(this.beaconsGroup);
        this.clearGhost();
        this.pickables = [];

        const { plan, floorIndex, selectedId, matchedIds, showHeatmap, designMode } = state;
        const width = plan.cols * CELL;
        const depth = plan.rows * CELL;

        this.buildWarehouseShell(width, depth, plan.cols, plan.rows, floorIndex, designMode);

        const floorEls = plan.elements.filter(e => (e.floor ?? 0) === floorIndex);
        for (const el of floorEls) {
            const isSelected = selectedId === el.id;
            const isMatched = matchedIds.has(el.id);
            const isDimmed = matchedIds.size > 0 && !isMatched;
            const group = this.buildElement3D(el, width, depth, isSelected, isMatched, isDimmed, showHeatmap);
            this.elementsGroup.add(group);
            if (isMatched) {
                this.addTargetBeacon(el, width, depth);
            }
        }
    }

    setCameraPreset(preset: CameraPreset): void {
        if (!this.currentState) return;
        const { cols, rows } = this.currentState.plan;
        const span = Math.max(cols, rows) * CELL;
        this.targetLookAt = new THREE.Vector3(0, 0.8, 0);
        if (preset === 'top') {
            this.targetCamPos = new THREE.Vector3(0.01, span * 1.18, 0.5);
        } else if (preset === 'front') {
            this.targetCamPos = new THREE.Vector3(0, span * 0.45, span * 1.05);
        } else {
            this.targetCamPos = new THREE.Vector3(span * 0.82, span * 0.72, span * 0.92);
        }
    }

    focusElement(el: WarehouseElement): void {
        if (!this.currentState) return;
        const width = this.currentState.plan.cols * CELL;
        const depth = this.currentState.plan.rows * CELL;
        const cx = (el.x + el.w / 2) * CELL - width / 2;
        const cz = (el.y + el.h / 2) * CELL - depth / 2;
        this.targetLookAt = new THREE.Vector3(cx, 1.2, cz);
        this.targetCamPos = new THREE.Vector3(cx + 8.5, 8.8, cz + 10.5);
    }

    // ── Architectural Warehouse Shell (Concrete Slab, Cutaway Walls, Doors, Truck) ──
    private buildWarehouseShell(
        width: number,
        depth: number,
        cols: number,
        rows: number,
        floorIndex: number,
        designMode: boolean
    ): void {
        // Outer plinth base (like architectural scale model in image 1)
        const plinth = new THREE.Mesh(
            new THREE.BoxGeometry(width + 3.6, 0.55, depth + 3.6),
            this.matPlinth
        );
        plinth.position.set(0, -0.32, 0);
        plinth.receiveShadow = true;
        this.worldGroup.add(plinth);

        // Main interior concrete floor slab (also used for raycasting placement!)
        const floorMesh = new THREE.Mesh(
            new THREE.BoxGeometry(width, 0.12, depth),
            this.matConcrete
        );
        floorMesh.position.set(0, -0.06, 0);
        floorMesh.receiveShadow = true;
        this.worldGroup.add(floorMesh);
        this.floorPlane = floorMesh;

        // Subtle concrete expansion joints / faint design grid
        const gridColor = designMode ? 0x64748b : 0xb8c2cf;
        const lineMat = new THREE.LineBasicMaterial({
            color: gridColor,
            transparent: true,
            opacity: designMode ? 0.55 : 0.28
        });
        const points: THREE.Vector3[] = [];
        for (let c = 0; c <= cols; c++) {
            const x = c * CELL - width / 2;
            points.push(new THREE.Vector3(x, 0.012, -depth / 2), new THREE.Vector3(x, 0.012, depth / 2));
        }
        for (let r = 0; r <= rows; r++) {
            const z = r * CELL - depth / 2;
            points.push(new THREE.Vector3(-width / 2, 0.012, z), new THREE.Vector3(width / 2, 0.012, z));
        }
        const gridGeo = new THREE.BufferGeometry().setFromPoints(points);
        this.worldGroup.add(new THREE.LineSegments(gridGeo, lineMat));

        // Cutaway exterior walls (Back wall at -Z, Left wall at -X)
        const wallH = floorIndex === 0 ? 4.4 : 3.6;
        const wallT = 0.28;

        // Back wall
        const backWall = new THREE.Mesh(new THREE.BoxGeometry(width + wallT * 2, wallH, wallT), this.matWall);
        backWall.position.set(0, wallH / 2, -depth / 2 - wallT / 2);
        backWall.castShadow = true;
        backWall.receiveShadow = true;
        this.worldGroup.add(backWall);

        // Navy top parapet trim on back wall (signature look from reference image 1)
        const backTrim = new THREE.Mesh(new THREE.BoxGeometry(width + wallT * 2 + 0.06, 0.28, wallT + 0.06), this.matWallTrim);
        backTrim.position.set(0, wallH + 0.12, -depth / 2 - wallT / 2);
        this.worldGroup.add(backTrim);

        // Clerestory windows along back wall
        const winCount = Math.max(3, Math.floor(cols / 3));
        const winGlassMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.2, metalness: 0.3, transparent: true, opacity: 0.6 });
        for (let i = 0; i < winCount; i++) {
            const wx = -width / 2 + ((i + 0.5) * width) / winCount;
            const win = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.75, wallT + 0.04), winGlassMat);
            win.position.set(wx, wallH - 0.95, -depth / 2 - wallT / 2);
            this.worldGroup.add(win);
        }

        // Left wall
        const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, depth), this.matWall);
        leftWall.position.set(-width / 2 - wallT / 2, wallH / 2, 0);
        leftWall.castShadow = true;
        leftWall.receiveShadow = true;
        this.worldGroup.add(leftWall);

        const leftTrim = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.06, 0.28, depth + 0.06), this.matWallTrim);
        leftTrim.position.set(-width / 2 - wallT / 2, wallH + 0.12, 0);
        this.worldGroup.add(leftTrim);

        // Roll-up shutter dock doors on Left wall (like reference image 2)
        if (floorIndex === 0) {
            const doorPositions = [-depth * 0.26, depth * 0.26];
            for (const dz of doorPositions) {
                const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.08, 2.75, 2.3), this.matDarkSteel);
                doorFrame.position.set(-width / 2 - wallT / 2, 1.38, dz);
                this.worldGroup.add(doorFrame);

                const shutter = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.12, 2.45, 2.05), this.matDoor);
                shutter.position.set(-width / 2 - wallT / 2, 1.24, dz);
                this.worldGroup.add(shutter);
            }

            // Miniature 3D delivery truck docked outside left wall (for instant physical scale!)
            this.addMiniatureTruck(-width / 2 - 2.35, depth * 0.26);
        }
    }

    private addMiniatureTruck(x: number, z: number): void {
        const g = new THREE.Group();
        const trailer = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.65, 1.35), this.matTruckWhite);
        trailer.position.set(0.35, 1.15, 0);
        trailer.castShadow = true;
        g.add(trailer);

        const cab = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.35, 1.28), this.matForkBody);
        cab.position.set(-1.82, 0.98, 0);
        cab.castShadow = true;
        g.add(cab);

        const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 1.14), this.matDarkSteel);
        windshield.position.set(-2.31, 1.22, 0);
        g.add(windshield);

        const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 12);
        wheelGeo.rotateX(Math.PI / 2);
        for (const wx of [-1.85, -0.5, 1.3]) {
            for (const wz of [-0.62, 0.62]) {
                const w = new THREE.Mesh(wheelGeo, this.matDarkSteel);
                w.position.set(wx, 0.28, wz);
                g.add(w);
            }
        }
        g.position.set(x, 0, z);
        this.worldGroup.add(g);
    }

    private addMiniatureForklift(parent: THREE.Group): void {
        const fg = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.52, 0.55), this.matForkBody);
        body.position.set(0, 0.36, 0);
        body.castShadow = true;
        fg.add(body);

        const mastL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.15, 0.06), this.matDarkSteel);
        mastL.position.set(0.42, 0.65, -0.18);
        fg.add(mastL);
        const mastR = mastL.clone();
        mastR.position.z = 0.18;
        fg.add(mastR);

        const roof = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.52), this.matDarkSteel);
        roof.position.set(-0.04, 1.05, 0);
        fg.add(roof);

        parent.add(fg);
    }

    // ── Physical 3D Warehouse Elements ──────────────────────────────────────
    private buildElement3D(
        el: WarehouseElement,
        worldW: number,
        worldD: number,
        isSelected: boolean,
        isMatched: boolean,
        isDimmed: boolean,
        showHeatmap: boolean
    ): THREE.Group {
        const g = new THREE.Group();
        const ew = el.w * CELL - 0.14;
        const ed = el.h * CELL - 0.14;
        const cx = (el.x + el.w / 2) * CELL - worldW / 2;
        const cz = (el.y + el.h / 2) * CELL - worldD / 2;
        g.position.set(cx, 0, cz);
        g.userData['elementId'] = el.id;

        const occ = calculateOccupancyPct(el);

        // Selection / search highlight plinth under element
        if (isSelected || isMatched) {
            const ring = new THREE.Mesh(
                new THREE.BoxGeometry(ew + 0.24, 0.08, ed + 0.24),
                new THREE.MeshStandardMaterial({
                    color: isMatched ? 0xb9ff66 : 0x38bdf8,
                    emissive: isMatched ? 0x65a30d : 0x0284c7,
                    emissiveIntensity: isMatched ? 0.55 : 0.25,
                    roughness: 0.4
                })
            );
            ring.position.y = 0.04;
            g.add(ring);
        }

        // Heatmap floor tint plate if active
        if (showHeatmap && el.capacity > 0) {
            const hmColor = occ >= 85 ? 0xdc2626 : occ >= 60 ? 0xea580c : 0x16a34a;
            const plate = new THREE.Mesh(
                new THREE.BoxGeometry(ew + 0.1, 0.05, ed + 0.1),
                new THREE.MeshStandardMaterial({ color: hmColor, transparent: true, opacity: 0.55, roughness: 0.6 })
            );
            plate.position.y = 0.025;
            g.add(plate);
        }

        if (el.type === 'rack') {
            this.buildSteelRack(g, ew, ed, Math.max(2, Math.min(5, el.levels || 4)), occ);
        } else if (el.type === 'pallet') {
            this.buildPalletZone(g, ew, ed, occ);
        } else if (el.type === 'cold') {
            this.buildColdRoom(g, ew, ed, occ);
        } else if (el.type === 'secure') {
            this.buildSecureCage(g, ew, ed, occ);
        } else if (el.type === 'receiving' || el.type === 'dispatch') {
            this.buildDockZone(g, ew, ed, el.type === 'receiving', occ);
        } else if (el.type === 'forklift') {
            this.buildForkliftLane(g, ew, ed);
        } else {
            this.buildPartitionWall(g, ew, ed);
        }

        // Invisible clickable bounding hit-box for effortless 1-click selection in 3D
        const hitHeight = el.type === 'forklift' ? 0.5 : el.type === 'rack' ? Math.max(2, el.levels || 3) * 0.72 + 0.4 : 2.1;
        const hitBox = new THREE.Mesh(
            new THREE.BoxGeometry(ew + 0.12, hitHeight, ed + 0.12),
            new THREE.MeshBasicMaterial({ visible: false })
        );
        hitBox.position.y = hitHeight / 2;
        hitBox.userData['elementId'] = el.id;
        g.add(hitBox);
        this.pickables.push(hitBox);

        // Floating crisp code sign above the structure (always readable!)
        if (el.type !== 'forklift' && el.type !== 'wall') {
            const labelY = el.type === 'rack' ? Math.max(2, Math.min(5, el.levels || 4)) * 0.72 + 0.75 : 2.55;
            const sprite = this.createLabelSprite(
                el.code,
                el.capacity > 0 ? `%${occ}` : '',
                isMatched ? '#B9FF66' : isSelected ? '#38bdf8' : '#ffffff',
                isMatched ? '#0f172a' : 'rgba(15, 23, 42, 0.86)'
            );
            sprite.position.set(0, labelY, 0);
            if (isDimmed) {
                sprite.material.opacity = 0.22;
            }
            g.add(sprite);
        }

        if (isDimmed) {
            g.traverse(obj => {
                if (obj instanceof THREE.Mesh && obj !== hitBox) {
                    const m = (obj.material as THREE.Material).clone() as THREE.MeshStandardMaterial;
                    m.transparent = true;
                    m.opacity = 0.34;
                    obj.material = m;
                }
            });
        }

        return g;
    }

    /** Multi-tier industrial steel pallet rack (blue uprights + orange beams + kraft cartons) */
    private buildSteelRack(g: THREE.Group, w: number, d: number, levels: number, occPct: number): void {
        const tierH = 0.72;
        const totalH = levels * tierH + 0.25;
        const postGeo = new THREE.BoxGeometry(0.08, totalH, 0.08);
        const cols = Math.max(2, Math.round(w / CELL) + 1);

        // Blue steel upright posts
        for (let i = 0; i < cols; i++) {
            const px = -w / 2 + 0.06 + (i * (w - 0.12)) / (cols - 1);
            for (const pz of [-d / 2 + 0.06, d / 2 - 0.06]) {
                const post = new THREE.Mesh(postGeo, this.matUpright);
                post.position.set(px, totalH / 2, pz);
                post.castShadow = true;
                g.add(post);
            }
        }

        // Orange horizontal beams + decks + stacked cardboard boxes proportional to occupancy
        const slotsPerTier = Math.max(2, Math.floor(w / 0.72));
        const totalSlots = slotsPerTier * levels;
        const filledSlots = Math.round((occPct / 100) * totalSlots);
        let boxCounter = 0;

        for (let lv = 0; lv < levels; lv++) {
            const y = 0.18 + lv * tierH;
            const beamGeo = new THREE.BoxGeometry(w, 0.07, 0.06);
            for (const pz of [-d / 2 + 0.06, d / 2 - 0.06]) {
                const beam = new THREE.Mesh(beamGeo, this.matBeam);
                beam.position.set(0, y, pz);
                beam.castShadow = true;
                g.add(beam);
            }
            const deck = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.03, d - 0.1), this.matDeck);
            deck.position.set(0, y + 0.03, 0);
            deck.receiveShadow = true;
            g.add(deck);

            // Place kraft cardboard boxes on each slot
            const slotW = (w - 0.2) / slotsPerTier;
            for (let s = 0; s < slotsPerTier; s++) {
                boxCounter++;
                if (boxCounter > filledSlots) continue;
                const bx = -w / 2 + 0.1 + slotW * (s + 0.5);
                const bw = Math.min(slotW * 0.84, 0.62);
                const bh = 0.42 + ((s + lv) % 2) * 0.1;
                const bd = Math.min(d * 0.78, 0.95);
                const mat = (s + lv) % 3 === 0 ? this.matBox1 : (s + lv) % 3 === 1 ? this.matBox2 : this.matBox3;
                const box = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
                box.position.set(bx, y + 0.05 + bh / 2, 0);
                box.castShadow = true;
                box.receiveShadow = true;
                g.add(box);
            }
        }
    }

    /** Wooden Euro pallets stacked with cartons inside a yellow-taped floor zone */
    private buildPalletZone(g: THREE.Group, w: number, d: number, occPct: number): void {
        const border = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), this.matTape);
        border.position.y = 0.01;
        g.add(border);
        const inner = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, 0.024, d - 0.14), this.matConcrete);
        inner.position.y = 0.012;
        g.add(inner);

        const pxCount = Math.max(1, Math.floor(w / 1.35));
        const pzCount = Math.max(1, Math.floor(d / 1.35));
        const total = pxCount * pzCount;
        const active = Math.max(1, Math.round((occPct / 100) * total));
        let idx = 0;

        for (let ix = 0; ix < pxCount; ix++) {
            for (let iz = 0; iz < pzCount; iz++) {
                idx++;
                const x = -w / 2 + ((ix + 0.5) * w) / pxCount;
                const z = -d / 2 + ((iz + 0.5) * d) / pzCount;
                const pw = Math.min(1.05, (w / pxCount) - 0.24);
                const pd = Math.min(1.05, (d / pzCount) - 0.24);

                const pallet = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.14, pd), this.matWood);
                pallet.position.set(x, 0.08, z);
                pallet.castShadow = true;
                g.add(pallet);

                if (idx <= active && occPct > 0) {
                    const stackH = 0.65 + ((ix + iz) % 2) * 0.42;
                    const cargo = new THREE.Mesh(
                        new THREE.BoxGeometry(pw * 0.88, stackH, pd * 0.88),
                        (ix + iz) % 2 === 0 ? this.matBox1 : this.matBox3
                    );
                    cargo.position.set(x, 0.15 + stackH / 2, z);
                    cargo.castShadow = true;
                    cargo.receiveShadow = true;
                    g.add(cargo);
                }
            }
        }
    }

    /** Insulated white & glass cold-storage room with rooftop cooling unit */
    private buildColdRoom(g: THREE.Group, w: number, d: number, occPct: number): void {
        const h = 2.15;
        const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), this.matColdWall);
        back.position.set(0, h / 2, -d / 2 + 0.07);
        back.castShadow = true;
        g.add(back);

        const left = new THREE.Mesh(new THREE.BoxGeometry(0.14, h, d), this.matColdWall);
        left.position.set(-w / 2 + 0.07, h / 2, 0);
        left.castShadow = true;
        g.add(left);

        const right = left.clone();
        right.position.x = w / 2 - 0.07;
        g.add(right);

        const glassFront = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, h - 0.15, 0.08), this.matColdGlass);
        glassFront.position.set(0, h / 2, d / 2 - 0.05);
        g.add(glassFront);

        const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.14, d + 0.08), this.matColdWall);
        roof.position.set(0, h + 0.06, 0);
        roof.castShadow = true;
        g.add(roof);

        // Rooftop AC / Chiller unit
        const chiller = new THREE.Mesh(new THREE.BoxGeometry(Math.min(1.1, w * 0.45), 0.36, Math.min(0.85, d * 0.4)), this.matDoor);
        chiller.position.set(0, h + 0.3, 0);
        chiller.castShadow = true;
        g.add(chiller);

        if (occPct > 0) {
            const innerBox = new THREE.Mesh(new THREE.BoxGeometry(w * 0.55, 0.9, d * 0.5), this.matBox3);
            innerBox.position.set(0, 0.48, 0);
            g.add(innerBox);
        }
    }

    /** High-security glass/steel cage for valuable electronics */
    private buildSecureCage(g: THREE.Group, w: number, d: number, occPct: number): void {
        const h = 2.0;
        const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), this.matSecureFrame);
        base.position.y = 0.04;
        g.add(base);

        const cage = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, h, d - 0.06), this.matSecureGlass);
        cage.position.y = h / 2 + 0.04;
        g.add(cage);

        const topFrame = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), this.matSecureFrame);
        topFrame.position.y = h + 0.08;
        g.add(topFrame);

        if (occPct > 0) {
            const cols = Math.max(2, Math.floor(w / 0.95));
            for (let i = 0; i < cols; i++) {
                const bx = -w / 2 + ((i + 0.5) * w) / cols;
                const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.72, Math.min(0.65, d * 0.55)), this.matBox2);
                box.position.set(bx, 0.45, 0);
                box.castShadow = true;
                g.add(box);
            }
        }
    }

    /** Receiving or Dispatch staging bay with workbench & outgoing boxes */
    private buildDockZone(g: THREE.Group, w: number, d: number, isReceiving: boolean, occPct: number): void {
        const pad = new THREE.Mesh(
            new THREE.BoxGeometry(w, 0.05, d),
            isReceiving ? this.matGreenZone : this.matLimeZone
        );
        pad.position.y = 0.025;
        pad.receiveShadow = true;
        g.add(pad);

        // Packing / Receiving Workbench
        const tableW = Math.min(1.6, w * 0.45);
        const table = new THREE.Mesh(new THREE.BoxGeometry(tableW, 0.78, 0.75), this.matWall);
        table.position.set(-w * 0.2, 0.42, 0);
        table.castShadow = true;
        g.add(table);

        if (occPct > 0 || true) {
            const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.48, 0.55), this.matBox1);
            box.position.set(w * 0.2, 0.29, 0);
            box.castShadow = true;
            g.add(box);
        }
    }

    /** Painted forklift aisle lane + miniature forklift */
    private buildForkliftLane(g: THREE.Group, w: number, d: number): void {
        const lane = new THREE.Mesh(
            new THREE.BoxGeometry(w, 0.015, d),
            new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.9 })
        );
        lane.position.y = 0.008;
        g.add(lane);

        const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, d), this.matTape);
        stripeL.position.set(-w / 2 + 0.06, 0.012, 0);
        g.add(stripeL);
        const stripeR = stripeL.clone();
        stripeR.position.x = w / 2 - 0.06;
        g.add(stripeR);

        this.addMiniatureForklift(g);
    }

    /** Architectural office/partition wall */
    private buildPartitionWall(g: THREE.Group, w: number, d: number): void {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 2.3, d), this.matWall);
        wall.position.y = 1.15;
        wall.castShadow = true;
        wall.receiveShadow = true;
        g.add(wall);

        const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.16, d + 0.04), this.matWallTrim);
        trim.position.y = 2.36;
        g.add(trim);
    }

    /** Bouncing 3D pin beacon above searched material's rack */
    private addTargetBeacon(el: WarehouseElement, worldW: number, worldD: number): void {
        const cx = (el.x + el.w / 2) * CELL - worldW / 2;
        const cz = (el.y + el.h / 2) * CELL - worldD / 2;
        const baseY = el.type === 'rack' ? Math.max(2, el.levels || 4) * 0.72 + 1.55 : 3.2;

        const pinGroup = new THREE.Group();
        const cone = new THREE.Mesh(
            new THREE.ConeGeometry(0.38, 0.85, 16),
            new THREE.MeshStandardMaterial({ color: 0xb9ff66, emissive: 0x65a30d, emissiveIntensity: 0.65, roughness: 0.25 })
        );
        cone.rotation.x = Math.PI;
        pinGroup.add(cone);

        const badge = this.createLabelSprite(`BURADA · ${el.code}`, '', '#0b111c', '#B9FF66');
        badge.position.set(0, 0.85, 0);
        badge.scale.set(2.9, 0.95, 1);
        pinGroup.add(badge);

        pinGroup.position.set(cx, baseY, cz);
        pinGroup.userData['baseY'] = baseY;
        this.beaconsGroup.add(pinGroup);
    }

    private createLabelSprite(title: string, sub: string, textColor: string, bgColor: string): THREE.Sprite {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 84;
        const ctx = canvas.getContext('2d');
        if (ctx) {
            ctx.fillStyle = bgColor;
            ctx.beginPath();
            ctx.roundRect(8, 8, 240, 68, 22);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.22)';
            ctx.lineWidth = 3;
            ctx.stroke();

            ctx.fillStyle = textColor;
            ctx.font = '700 30px Inter, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const text = sub ? `${title} · ${sub}` : title;
            ctx.fillText(text, 128, 44);
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.needsUpdate = true;
        const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
        const sprite = new THREE.Sprite(mat);
        sprite.scale.set(1.85, 0.6, 1);
        return sprite;
    }

    // ── Pointer Raycasting for 3D Selection & Design Ghost Placement ────────
    private updatePointer(e: PointerEvent): void {
        if (!this.renderer) return;
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    }

    private raycastFloorCell(): { x: number; y: number } | null {
        if (!this.camera || !this.floorPlane || !this.currentState) return null;
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const hits = this.raycaster.intersectObject(this.floorPlane, false);
        if (!hits.length) return null;
        const p = hits[0].point;
        const { cols, rows } = this.currentState.plan;
        const gx = Math.floor((p.x + (cols * CELL) / 2) / CELL);
        const gy = Math.floor((p.z + (rows * CELL) / 2) / CELL);
        if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) return null;
        return { x: gx, y: gy };
    }

    private onPointerDown = (e: PointerEvent): void => {
        this.pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    private onPointerMove = (e: PointerEvent): void => {
        if (!this.currentState?.designMode || !this.currentState.placementSpec) {
            this.clearGhost();
            return;
        }
        this.updatePointer(e);
        const cell = this.raycastFloorCell();
        if (!cell) {
            this.clearGhost();
            return;
        }
        const spec = this.currentState.placementSpec;
        const { plan, floorIndex } = this.currentState;
        const valid = canPlaceElement(plan, cell.x, cell.y, spec.w, spec.h, spec.ignoreId, floorIndex);

        const width = plan.cols * CELL;
        const depth = plan.rows * CELL;
        const ew = spec.w * CELL - 0.14;
        const ed = spec.h * CELL - 0.14;
        const cx = (cell.x + spec.w / 2) * CELL - width / 2;
        const cz = (cell.y + spec.h / 2) * CELL - depth / 2;

        if (!this.ghostMesh) {
            this.ghostMesh = new THREE.Mesh(new THREE.BoxGeometry(ew, 1.8, ed), valid ? this.ghostValidMat : this.ghostInvalidMat);
            this.ghostGroup.add(this.ghostMesh);
        } else {
            this.ghostMesh.geometry.dispose();
            this.ghostMesh.geometry = new THREE.BoxGeometry(ew, 1.8, ed);
            this.ghostMesh.material = valid ? this.ghostValidMat : this.ghostInvalidMat;
        }
        this.ghostMesh.position.set(cx, 0.92, cz);
    };

    private onPointerUp = (e: PointerEvent): void => {
        const dx = Math.abs(e.clientX - this.pointerDownPos.x);
        const dy = Math.abs(e.clientY - this.pointerDownPos.y);
        if (dx > 6 || dy > 6) return; // Was an orbit drag, not a click!
        if (!this.camera || !this.currentState) return;

        this.updatePointer(e);

        // If actively placing/moving in Design Mode, drop onto floor cell!
        if (this.currentState.designMode && this.currentState.placementSpec) {
            const cell = this.raycastFloorCell();
            if (cell) {
                this.callbacks.onFloorCellClick(cell.x, cell.y);
            }
            return;
        }

        // Otherwise raycast against 3D racks/pallets/rooms
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const hits = this.raycaster.intersectObjects(this.pickables, false);
        if (hits.length > 0) {
            const elId = hits[0].object.userData['elementId'] as string | undefined;
            if (elId) {
                this.callbacks.onSelectElement(elId);
                return;
            }
        }
    };

    private clearGhost(): void {
        if (this.ghostMesh) {
            this.ghostMesh.geometry.dispose();
            this.ghostGroup.remove(this.ghostMesh);
            this.ghostMesh = null;
        }
    }

    private clearGroup(group: THREE.Group): void {
        while (group.children.length > 0) {
            const child = group.children[0];
            group.remove(child);
            child.traverse(o => {
                if (o instanceof THREE.Mesh) {
                    o.geometry?.dispose();
                } else if (o instanceof THREE.Sprite) {
                    o.material.map?.dispose();
                    o.material.dispose();
                }
            });
        }
    }

    dispose(): void {
        cancelAnimationFrame(this.animId);
        this.resizeObserver?.disconnect();
        if (this.renderer) {
            const dom = this.renderer.domElement;
            dom.removeEventListener('pointerdown', this.onPointerDown);
            dom.removeEventListener('pointermove', this.onPointerMove);
            dom.removeEventListener('pointerup', this.onPointerUp);
            this.renderer.dispose();
        }
        this.controls?.dispose();
    }
}
