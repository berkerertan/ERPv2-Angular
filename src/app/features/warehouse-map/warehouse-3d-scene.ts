import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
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

const CELL = 1.65;

/** Lightweight procedural PBR textures (cached once, zero network overhead, 60 FPS) */
class WarehouseTextures {
    readonly concreteMap: THREE.CanvasTexture;
    readonly concreteBump: THREE.CanvasTexture;
    readonly wallMap: THREE.CanvasTexture;
    readonly woodMap: THREE.CanvasTexture;
    readonly shutterMap: THREE.CanvasTexture;
    readonly boxMaps: THREE.CanvasTexture[];

    constructor() {
        this.concreteMap = this.makeConcreteTexture(false);
        this.concreteBump = this.makeConcreteTexture(true);
        this.wallMap = this.makeWallCladdingTexture();
        this.woodMap = this.makeWoodPalletTexture();
        this.shutterMap = this.makeShutterTexture();
        this.boxMaps = [
            this.makeCardboardTexture('#cca06e', '#b98952', true),
            this.makeCardboardTexture('#be8f5a', '#a87843', false),
            this.makeCardboardTexture('#d9b589', '#c49a67', true)
        ];
    }

    private makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        return [c, c.getContext('2d')];
    }

    private makeConcreteTexture(isBump: boolean): THREE.CanvasTexture {
        const [c, ctx] = this.makeCanvas(512, 512);
        if (ctx) {
            ctx.fillStyle = isBump ? '#808080' : '#d6dce3';
            ctx.fillRect(0, 0, 512, 512);

            // Fine troweled concrete mineral speckles
            for (let i = 0; i < 4200; i++) {
                const x = (i * 97) % 512;
                const y = (i * 53 + Math.floor(i / 7) * 19) % 512;
                const s = (i % 3) + 1;
                const shade = isBump
                    ? (i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)')
                    : (i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(71,85,105,0.07)');
                ctx.fillStyle = shade;
                ctx.fillRect(x, y, s, s);
            }

            // Subtle polished concrete sheen clouds
            for (let i = 0; i < 18; i++) {
                const gx = (i * 131) % 512;
                const gy = (i * 197) % 512;
                const grad = ctx.createRadialGradient(gx, gy, 10, gx, gy, 95);
                grad.addColorStop(0, isBump ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.12)');
                grad.addColorStop(1, 'rgba(255,255,255,0)');
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, 512, 512);
            }

            // Architectural concrete slab expansion seams
            ctx.strokeStyle = isBump ? 'rgba(0,0,0,0.45)' : 'rgba(100,116,139,0.22)';
            ctx.lineWidth = 2;
            ctx.strokeRect(1, 1, 254, 254);
            ctx.strokeRect(256, 1, 254, 254);
            ctx.strokeRect(1, 256, 254, 254);
            ctx.strokeRect(256, 256, 254, 254);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(5, 3.5);
        if (!isBump) tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    private makeWallCladdingTexture(): THREE.CanvasTexture {
        const [c, ctx] = this.makeCanvas(256, 256);
        if (ctx) {
            ctx.fillStyle = '#e8edf3';
            ctx.fillRect(0, 0, 256, 256);
            // Insulated architectural sandwich panel vertical joints
            for (let x = 0; x < 256; x += 32) {
                ctx.fillStyle = 'rgba(100,116,139,0.14)';
                ctx.fillRect(x, 0, 2, 256);
                ctx.fillStyle = 'rgba(255,255,255,0.45)';
                ctx.fillRect(x + 2, 0, 2, 256);
            }
            // Lower kick-plate dado rail
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(0, 200, 256, 56);
            ctx.fillStyle = '#64748b';
            ctx.fillRect(0, 198, 256, 3);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.repeat.set(6, 1);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    private makeWoodPalletTexture(): THREE.CanvasTexture {
        const [c, ctx] = this.makeCanvas(256, 256);
        if (ctx) {
            ctx.fillStyle = '#c49660';
            ctx.fillRect(0, 0, 256, 256);
            for (let y = 0; y < 256; y += 36) {
                ctx.fillStyle = y % 72 === 0 ? '#b98952' : '#ca9e68';
                ctx.fillRect(0, y, 256, 30);
                // Wood grain streaks
                ctx.fillStyle = 'rgba(92,58,24,0.12)';
                ctx.fillRect(0, y + 8, 256, 2);
                ctx.fillRect(0, y + 19, 256, 1.5);
                // Plank gap
                ctx.fillStyle = '#5c3d1e';
                ctx.fillRect(0, y + 30, 256, 6);
            }
        }
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    private makeShutterTexture(): THREE.CanvasTexture {
        const [c, ctx] = this.makeCanvas(256, 256);
        if (ctx) {
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(0, 0, 256, 256);
            for (let y = 0; y < 256; y += 14) {
                ctx.fillStyle = '#e2e8f0';
                ctx.fillRect(0, y, 256, 9);
                ctx.fillStyle = '#64748b';
                ctx.fillRect(0, y + 10, 256, 3);
            }
            // Bottom yellow-black safety bumper stripe
            ctx.fillStyle = '#eab308';
            ctx.fillRect(0, 232, 256, 24);
            ctx.fillStyle = '#1e293b';
            for (let x = -24; x < 280; x += 28) {
                ctx.beginPath();
                ctx.moveTo(x, 256);
                ctx.lineTo(x + 14, 256);
                ctx.lineTo(x + 26, 232);
                ctx.lineTo(x + 12, 232);
                ctx.closePath();
                ctx.fill();
            }
        }
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    private makeCardboardTexture(base: string, tape: string, withLabel: boolean): THREE.CanvasTexture {
        const [c, ctx] = this.makeCanvas(256, 256);
        if (ctx) {
            ctx.fillStyle = base;
            ctx.fillRect(0, 0, 256, 256);

            // Subtle kraft paper fiber grain
            for (let i = 0; i < 900; i++) {
                ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(85,50,20,0.08)';
                ctx.fillRect((i * 73) % 256, (i * 41) % 256, 4, 2);
            }

            // Cardboard seam border
            ctx.strokeStyle = 'rgba(72,44,18,0.28)';
            ctx.lineWidth = 4;
            ctx.strokeRect(2, 2, 252, 252);

            // Packing tape strip across center
            ctx.fillStyle = tape;
            ctx.fillRect(0, 114, 256, 28);
            ctx.fillStyle = 'rgba(255,255,255,0.14)';
            ctx.fillRect(0, 116, 256, 5);

            // White shipping barcode label on corner
            if (withLabel) {
                ctx.fillStyle = '#f8fafc';
                ctx.fillRect(156, 22, 78, 54);
                ctx.fillStyle = '#1e293b';
                ctx.fillRect(164, 30, 56, 6);
                for (let bx = 164; bx < 224; bx += 5) {
                    ctx.fillRect(bx, 42, (bx % 3) + 1.5, 24);
                }
            }

            // Small handling arrows icon bottom-left
            ctx.fillStyle = 'rgba(55,34,15,0.55)';
            ctx.fillRect(22, 214, 32, 4);
            ctx.beginPath();
            ctx.moveTo(28, 208);
            ctx.lineTo(34, 196);
            ctx.lineTo(40, 208);
            ctx.fill();
        }
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    dispose(): void {
        this.concreteMap.dispose();
        this.concreteBump.dispose();
        this.wallMap.dispose();
        this.woodMap.dispose();
        this.shutterMap.dispose();
        this.boxMaps.forEach(t => t.dispose());
    }
}

export class Warehouse3DScene {
    private renderer: THREE.WebGLRenderer | null = null;
    private scene: THREE.Scene | null = null;
    private camera: THREE.PerspectiveCamera | null = null;
    private controls: OrbitControls | null = null;
    private pmremEnv: THREE.WebGLRenderTarget | null = null;
    private textures: WarehouseTextures | null = null;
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
    private ghostValidMat = new THREE.MeshStandardMaterial({ color: 0x84cc16, transparent: true, opacity: 0.45, roughness: 0.35 });
    private ghostInvalidMat = new THREE.MeshStandardMaterial({ color: 0xef4444, transparent: true, opacity: 0.48, roughness: 0.35 });

    private targetCamPos: THREE.Vector3 | null = null;
    private targetLookAt: THREE.Vector3 | null = null;
    private clock = new THREE.Clock();

    // Cached PBR materials (initialized with procedural textures)
    private matConcrete!: THREE.MeshStandardMaterial;
    private matPlinth!: THREE.MeshStandardMaterial;
    private matWall!: THREE.MeshStandardMaterial;
    private matWallTrim!: THREE.MeshStandardMaterial;
    private matDoor!: THREE.MeshStandardMaterial;
    private matUpright!: THREE.MeshStandardMaterial;
    private matBeam!: THREE.MeshStandardMaterial;
    private matDeck!: THREE.MeshStandardMaterial;
    private matWood!: THREE.MeshStandardMaterial;
    private matBoxes: THREE.MeshStandardMaterial[] = [];
    private matTape!: THREE.MeshStandardMaterial;
    private matColdWall!: THREE.MeshStandardMaterial;
    private matColdGlass!: THREE.MeshPhysicalMaterial;
    private matSecureFrame!: THREE.MeshStandardMaterial;
    private matSecureGlass!: THREE.MeshPhysicalMaterial;
    private matGreenZone!: THREE.MeshStandardMaterial;
    private matLimeZone!: THREE.MeshStandardMaterial;
    private matForkBody!: THREE.MeshStandardMaterial;
    private matDarkSteel!: THREE.MeshStandardMaterial;
    private matTruckWhite!: THREE.MeshStandardMaterial;
    private matTruss!: THREE.MeshStandardMaterial;

    constructor(private container: HTMLElement, private callbacks: SceneCallbacks) {
        this.init();
    }

    private initMaterials(tex: WarehouseTextures): void {
        this.matConcrete = new THREE.MeshStandardMaterial({
            map: tex.concreteMap,
            bumpMap: tex.concreteBump,
            bumpScale: 0.025,
            roughness: 0.78,
            metalness: 0.06
        });
        this.matPlinth = new THREE.MeshStandardMaterial({ color: 0x9aa5b4, roughness: 0.85, metalness: 0.08 });
        this.matWall = new THREE.MeshStandardMaterial({ map: tex.wallMap, roughness: 0.76, metalness: 0.05 });
        this.matWallTrim = new THREE.MeshStandardMaterial({ color: 0x1b365d, roughness: 0.42, metalness: 0.25 });
        this.matDoor = new THREE.MeshStandardMaterial({ map: tex.shutterMap, roughness: 0.45, metalness: 0.42 });
        this.matUpright = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35, metalness: 0.65 });
        this.matBeam = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.38, metalness: 0.35 });
        this.matDeck = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.58, metalness: 0.32 });
        this.matWood = new THREE.MeshStandardMaterial({ map: tex.woodMap, roughness: 0.88, metalness: 0.03 });
        this.matBoxes = tex.boxMaps.map(m => new THREE.MeshStandardMaterial({ map: m, roughness: 0.86, metalness: 0.02 }));
        this.matTape = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55, metalness: 0.08 });
        this.matColdWall = new THREE.MeshStandardMaterial({ color: 0xe8f4fc, roughness: 0.3, metalness: 0.22 });
        this.matColdGlass = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.38, roughness: 0.1, metalness: 0.1, transmission: 0.25 });
        this.matSecureFrame = new THREE.MeshStandardMaterial({ color: 0x3b1d6a, roughness: 0.35, metalness: 0.6 });
        this.matSecureGlass = new THREE.MeshPhysicalMaterial({ color: 0xa855f7, transparent: true, opacity: 0.24, roughness: 0.15, metalness: 0.15 });
        this.matGreenZone = new THREE.MeshStandardMaterial({ color: 0x3d845a, roughness: 0.72, metalness: 0.06 });
        this.matLimeZone = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.6, metalness: 0.1 });
        this.matForkBody = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.32, metalness: 0.32 });
        this.matDarkSteel = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.55 });
        this.matTruckWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38, metalness: 0.15 });
        this.matTruss = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.48, metalness: 0.5, transparent: true, opacity: 0.55 });
    }

    private init(): void {
        try {
            const width = Math.max(this.container.clientWidth, 400);
            const height = Math.max(this.container.clientHeight, 360);

            const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
            renderer.setSize(width, height);
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
            renderer.shadowMap.enabled = true;
            renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            renderer.toneMapping = THREE.ACESFilmicToneMapping;
            renderer.toneMappingExposure = 1.05;
            this.container.innerHTML = '';
            this.container.appendChild(renderer.domElement);
            this.renderer = renderer;

            const scene = new THREE.Scene();
            scene.background = new THREE.Color(0x1f344d);
            scene.fog = new THREE.Fog(0x1f344d, 48, 95);
            this.scene = scene;

            // Studio PBR reflections (zero GPU bloat, huge realism upgrade!)
            const pmrem = new THREE.PMREMGenerator(renderer);
            this.pmremEnv = pmrem.fromScene(new RoomEnvironment(), 0.04);
            scene.environment = this.pmremEnv.texture;
            pmrem.dispose();

            this.textures = new WarehouseTextures();
            this.initMaterials(this.textures);

            const camera = new THREE.PerspectiveCamera(36, width / height, 0.5, 160);
            camera.position.set(20, 17, 23);
            this.camera = camera;

            // Calm, architectural OrbitControls (gentle sensitivity!)
            const controls = new OrbitControls(camera, renderer.domElement);
            controls.enableDamping = true;
            controls.dampingFactor = 0.06;
            controls.rotateSpeed = 0.35;
            controls.zoomSpeed = 0.55;
            controls.panSpeed = 0.55;
            controls.maxPolarAngle = Math.PI / 2.22;
            controls.minPolarAngle = 0.18;
            controls.minDistance = 10;
            controls.maxDistance = 46;
            controls.target.set(0, 0.9, 0);
            this.controls = controls;

            // Architectural sunlight + cool skylight fill
            const hemi = new THREE.HemisphereLight(0xf8fbff, 0x3b4d63, 0.85);
            scene.add(hemi);

            const sun = new THREE.DirectionalLight(0xfff7ea, 1.45);
            sun.position.set(18, 30, 20);
            sun.castShadow = true;
            sun.shadow.mapSize.width = 2048;
            sun.shadow.mapSize.height = 2048;
            sun.shadow.camera.near = 6;
            sun.shadow.camera.far = 75;
            const d = 24;
            sun.shadow.camera.left = -d;
            sun.shadow.camera.right = d;
            sun.shadow.camera.top = d;
            sun.shadow.camera.bottom = -d;
            sun.shadow.bias = -0.0004;
            scene.add(sun);

            const rim = new THREE.DirectionalLight(0x93c5fd, 0.4);
            rim.position.set(-20, 14, -16);
            scene.add(rim);

            scene.add(this.worldGroup);
            scene.add(this.elementsGroup);
            scene.add(this.ghostGroup);
            scene.add(this.beaconsGroup);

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
        for (const child of this.beaconsGroup.children) {
            const baseY = (child.userData['baseY'] as number) ?? 3.6;
            child.position.y = baseY + Math.sin(elapsed * 3.0) * 0.18;
        }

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
            this.targetCamPos = new THREE.Vector3(0.01, span * 1.15, 0.6);
        } else if (preset === 'front') {
            this.targetCamPos = new THREE.Vector3(0, span * 0.44, span * 1.05);
        } else {
            this.targetCamPos = new THREE.Vector3(span * 0.84, span * 0.72, span * 0.92);
        }
    }

    focusElement(el: WarehouseElement): void {
        if (!this.currentState) return;
        const width = this.currentState.plan.cols * CELL;
        const depth = this.currentState.plan.rows * CELL;
        const cx = (el.x + el.w / 2) * CELL - width / 2;
        const cz = (el.y + el.h / 2) * CELL - depth / 2;
        this.targetLookAt = new THREE.Vector3(cx, 1.3, cz);
        this.targetCamPos = new THREE.Vector3(cx + 9.5, 9.2, cz + 11.2);
    }

    private buildWarehouseShell(
        width: number,
        depth: number,
        cols: number,
        rows: number,
        floorIndex: number,
        designMode: boolean
    ): void {
        // Thick architectural concrete diorama plinth
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 4.4, 0.65, depth + 4.4), this.matPlinth);
        plinth.position.set(0, -0.38, 0);
        plinth.receiveShadow = true;
        this.worldGroup.add(plinth);

        // Concrete warehouse floor with procedural PBR grain & expansion joints
        const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, depth), this.matConcrete);
        floorMesh.position.set(0, -0.07, 0);
        floorMesh.receiveShadow = true;
        this.worldGroup.add(floorMesh);
        this.floorPlane = floorMesh;

        // Design-mode snap grid (subtle in locator mode, crisp in design mode)
        const lineMat = new THREE.LineBasicMaterial({
            color: designMode ? 0x475569 : 0x94a3b8,
            transparent: true,
            opacity: designMode ? 0.52 : 0.16
        });
        const points: THREE.Vector3[] = [];
        for (let c = 0; c <= cols; c++) {
            const x = c * CELL - width / 2;
            points.push(new THREE.Vector3(x, 0.015, -depth / 2), new THREE.Vector3(x, 0.015, depth / 2));
        }
        for (let r = 0; r <= rows; r++) {
            const z = r * CELL - depth / 2;
            points.push(new THREE.Vector3(-width / 2, 0.015, z), new THREE.Vector3(width / 2, 0.015, z));
        }
        this.worldGroup.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points), lineMat));

        // Cutaway exterior concrete panel walls (Back + Left)
        const wallH = floorIndex === 0 ? 4.6 : 3.8;
        const wallT = 0.32;

        const backWall = new THREE.Mesh(new THREE.BoxGeometry(width + wallT * 2, wallH, wallT), this.matWall);
        backWall.position.set(0, wallH / 2, -depth / 2 - wallT / 2);
        backWall.castShadow = true;
        backWall.receiveShadow = true;
        this.worldGroup.add(backWall);

        const backTrim = new THREE.Mesh(new THREE.BoxGeometry(width + wallT * 2 + 0.08, 0.3, wallT + 0.08), this.matWallTrim);
        backTrim.position.set(0, wallH + 0.13, -depth / 2 - wallT / 2);
        this.worldGroup.add(backTrim);

        // Industrial clerestory windows along back wall
        const winCount = Math.max(3, Math.floor(cols / 3));
        const winGlass = new THREE.MeshPhysicalMaterial({ color: 0xbfdbfe, roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.65 });
        for (let i = 0; i < winCount; i++) {
            const wx = -width / 2 + ((i + 0.5) * width) / winCount;
            const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, wallT + 0.04), this.matDarkSteel);
            frame.position.set(wx, wallH - 0.95, -depth / 2 - wallT / 2);
            this.worldGroup.add(frame);

            const pane = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.74, wallT + 0.06), winGlass);
            pane.position.set(wx, wallH - 0.95, -depth / 2 - wallT / 2);
            this.worldGroup.add(pane);
        }

        // Left wall
        const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, depth), this.matWall);
        leftWall.position.set(-width / 2 - wallT / 2, wallH / 2, 0);
        leftWall.castShadow = true;
        leftWall.receiveShadow = true;
        this.worldGroup.add(leftWall);

        const leftTrim = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.08, 0.3, depth + 0.08), this.matWallTrim);
        leftTrim.position.set(-width / 2 - wallT / 2, wallH + 0.13, 0);
        this.worldGroup.add(leftTrim);

        // Subtle cutaway overhead steel roof girders (adds architectural depth like reference image 2!)
        for (let i = 1; i <= 2; i++) {
            const bx = -width / 2 + (width * i) / 3;
            const beam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, depth * 0.42), this.matTruss);
            beam.position.set(bx, wallH - 0.25, -depth * 0.29);
            this.worldGroup.add(beam);
        }

        // Ribbed roll-up dock shutter doors + docked delivery trucks on ground floor
        if (floorIndex === 0) {
            const doorPositions = [-depth * 0.24, depth * 0.24];
            for (const dz of doorPositions) {
                const frame = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.1, 2.9, 2.45), this.matDarkSteel);
                frame.position.set(-width / 2 - wallT / 2, 1.45, dz);
                this.worldGroup.add(frame);

                const shutter = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.14, 2.65, 2.2), this.matDoor);
                shutter.position.set(-width / 2 - wallT / 2, 1.34, dz);
                this.worldGroup.add(shutter);
            }

            this.addMiniatureTruck(-width / 2 - 2.45, depth * 0.24);
        }
    }

    private addMiniatureTruck(x: number, z: number): void {
        const g = new THREE.Group();
        const trailer = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.75, 1.42), this.matTruckWhite);
        trailer.position.set(0.35, 1.2, 0);
        trailer.castShadow = true;
        g.add(trailer);

        const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.42, 0.24, 1.44), this.matWallTrim);
        stripe.position.set(0.35, 0.72, 0);
        g.add(stripe);

        const cab = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.4, 1.32), this.matForkBody);
        cab.position.set(-1.92, 1.02, 0);
        cab.castShadow = true;
        g.add(cab);

        const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 1.18), this.matDarkSteel);
        windshield.position.set(-2.43, 1.26, 0);
        g.add(windshield);

        const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 14);
        wheelGeo.rotateX(Math.PI / 2);
        for (const wx of [-1.95, -0.5, 1.35]) {
            for (const wz of [-0.65, 0.65]) {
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
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.54, 0.58), this.matForkBody);
        body.position.set(0, 0.38, 0);
        body.castShadow = true;
        fg.add(body);

        const counterweight = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.45, 0.58), this.matDarkSteel);
        counterweight.position.set(-0.36, 0.35, 0);
        fg.add(counterweight);

        const mastL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.25, 0.06), this.matDarkSteel);
        mastL.position.set(0.45, 0.68, -0.18);
        fg.add(mastL);
        const mastR = mastL.clone();
        mastR.position.z = 0.18;
        fg.add(mastR);

        // Forks
        const forkL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.08), this.matDarkSteel);
        forkL.position.set(0.72, 0.14, -0.16);
        fg.add(forkL);
        const forkR = forkL.clone();
        forkR.position.z = 0.16;
        fg.add(forkR);

        const roof = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.54), this.matDarkSteel);
        roof.position.set(-0.04, 1.1, 0);
        fg.add(roof);

        parent.add(fg);
    }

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

        if (isSelected || isMatched) {
            const ring = new THREE.Mesh(
                new THREE.BoxGeometry(ew + 0.24, 0.08, ed + 0.24),
                new THREE.MeshStandardMaterial({
                    color: isMatched ? 0xb9ff66 : 0x38bdf8,
                    emissive: isMatched ? 0x65a30d : 0x0284c7,
                    emissiveIntensity: isMatched ? 0.5 : 0.25,
                    roughness: 0.35
                })
            );
            ring.position.y = 0.04;
            g.add(ring);
        }

        if (showHeatmap && el.capacity > 0) {
            const hmColor = occ >= 85 ? 0xdc2626 : occ >= 60 ? 0xea580c : 0x16a34a;
            const plate = new THREE.Mesh(
                new THREE.BoxGeometry(ew + 0.1, 0.05, ed + 0.1),
                new THREE.MeshStandardMaterial({ color: hmColor, transparent: true, opacity: 0.52, roughness: 0.6 })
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

        const hitHeight = el.type === 'forklift' ? 0.5 : el.type === 'rack' ? Math.max(2, el.levels || 3) * 0.76 + 0.4 : 2.15;
        const hitBox = new THREE.Mesh(
            new THREE.BoxGeometry(ew + 0.12, hitHeight, ed + 0.12),
            new THREE.MeshBasicMaterial({ visible: false })
        );
        hitBox.position.y = hitHeight / 2;
        hitBox.userData['elementId'] = el.id;
        g.add(hitBox);
        this.pickables.push(hitBox);

        if (el.type !== 'forklift' && el.type !== 'wall') {
            const labelY = el.type === 'rack' ? Math.max(2, Math.min(5, el.levels || 4)) * 0.76 + 0.75 : 2.6;
            const sprite = this.createLabelSprite(
                el.code,
                el.capacity > 0 ? `%${occ}` : '',
                isMatched ? '#B9FF66' : isSelected ? '#38bdf8' : '#ffffff',
                isMatched ? '#0f172a' : 'rgba(15, 23, 42, 0.84)'
            );
            sprite.position.set(0, labelY, 0);
            if (isDimmed) sprite.material.opacity = 0.2;
            g.add(sprite);
        }

        if (isDimmed) {
            g.traverse(obj => {
                if (obj instanceof THREE.Mesh && obj !== hitBox) {
                    const m = (obj.material as THREE.Material).clone() as THREE.MeshStandardMaterial;
                    m.transparent = true;
                    m.opacity = 0.3;
                    obj.material = m;
                }
            });
        }

        return g;
    }

    /** Multi-tier industrial steel pallet rack with side X-bracing, wood pallets, and textured kraft boxes */
    private buildSteelRack(g: THREE.Group, w: number, d: number, levels: number, occPct: number): void {
        const tierH = 0.76;
        const totalH = levels * tierH + 0.28;
        const postGeo = new THREE.BoxGeometry(0.085, totalH, 0.085);
        const cols = Math.max(2, Math.round(w / CELL) + 1);

        for (let i = 0; i < cols; i++) {
            const px = -w / 2 + 0.06 + (i * (w - 0.12)) / (cols - 1);
            for (const pz of [-d / 2 + 0.06, d / 2 - 0.06]) {
                const post = new THREE.Mesh(postGeo, this.matUpright);
                post.position.set(px, totalH / 2, pz);
                post.castShadow = true;
                g.add(post);
            }
            // Side diagonal cross-bracing between front & back uprights
            for (let lv = 0; lv < levels; lv++) {
                const brace = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, d - 0.12), this.matUpright);
                brace.position.set(px, 0.28 + lv * tierH + tierH * 0.4, 0);
                brace.rotation.x = lv % 2 === 0 ? 0.35 : -0.35;
                g.add(brace);
            }
        }

        const slotsPerTier = Math.max(2, Math.floor(w / 0.78));
        const totalSlots = slotsPerTier * levels;
        const filledSlots = Math.round((occPct / 100) * totalSlots);
        let boxCounter = 0;

        for (let lv = 0; lv < levels; lv++) {
            const y = 0.16 + lv * tierH;
            const beamGeo = new THREE.BoxGeometry(w, 0.08, 0.065);
            for (const pz of [-d / 2 + 0.06, d / 2 - 0.06]) {
                const beam = new THREE.Mesh(beamGeo, this.matBeam);
                beam.position.set(0, y, pz);
                beam.castShadow = true;
                g.add(beam);
            }
            const deck = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.03, d - 0.12), this.matDeck);
            deck.position.set(0, y + 0.035, 0);
            deck.receiveShadow = true;
            g.add(deck);

            const slotW = (w - 0.22) / slotsPerTier;
            for (let s = 0; s < slotsPerTier; s++) {
                boxCounter++;
                if (boxCounter > filledSlots) continue;
                const bx = -w / 2 + 0.11 + slotW * (s + 0.5);
                const bw = Math.min(slotW * 0.85, 0.66);
                const bd = Math.min(d * 0.8, 1.0);

                // Wooden pallet base under each box stack
                const pal = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.04, 0.065, bd + 0.04), this.matWood);
                pal.position.set(bx, y + 0.08, 0);
                g.add(pal);

                // Textured cardboard carton with packing tape & shipping label
                const bh = 0.4 + ((s + lv) % 2) * 0.11;
                const mat = this.matBoxes[(s + lv) % this.matBoxes.length];
                const box = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
                box.position.set(bx, y + 0.115 + bh / 2, 0);
                box.castShadow = true;
                box.receiveShadow = true;
                g.add(box);
            }
        }
    }

    private buildPalletZone(g: THREE.Group, w: number, d: number, occPct: number): void {
        const border = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), this.matTape);
        border.position.y = 0.01;
        g.add(border);
        const inner = new THREE.Mesh(new THREE.BoxGeometry(w - 0.16, 0.024, d - 0.16), this.matConcrete);
        inner.position.y = 0.012;
        g.add(inner);

        const pxCount = Math.max(1, Math.floor(w / 1.4));
        const pzCount = Math.max(1, Math.floor(d / 1.4));
        const total = pxCount * pzCount;
        const active = Math.max(1, Math.round((occPct / 100) * total));
        let idx = 0;

        for (let ix = 0; ix < pxCount; ix++) {
            for (let iz = 0; iz < pzCount; iz++) {
                idx++;
                const x = -w / 2 + ((ix + 0.5) * w) / pxCount;
                const z = -d / 2 + ((iz + 0.5) * d) / pzCount;
                const pw = Math.min(1.12, (w / pxCount) - 0.24);
                const pd = Math.min(1.12, (d / pzCount) - 0.24);

                const pallet = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.14, pd), this.matWood);
                pallet.position.set(x, 0.08, z);
                pallet.castShadow = true;
                g.add(pallet);

                if (idx <= active && occPct > 0) {
                    const b1H = 0.52;
                    const box1 = new THREE.Mesh(
                        new THREE.BoxGeometry(pw * 0.9, b1H, pd * 0.9),
                        this.matBoxes[(ix + iz) % this.matBoxes.length]
                    );
                    box1.position.set(x, 0.15 + b1H / 2, z);
                    box1.castShadow = true;
                    box1.receiveShadow = true;
                    g.add(box1);

                    if ((ix + iz) % 2 === 0) {
                        const b2H = 0.42;
                        const box2 = new THREE.Mesh(
                            new THREE.BoxGeometry(pw * 0.78, b2H, pd * 0.78),
                            this.matBoxes[(ix + iz + 1) % this.matBoxes.length]
                        );
                        box2.position.set(x, 0.15 + b1H + b2H / 2, z);
                        box2.castShadow = true;
                        g.add(box2);
                    }
                }
            }
        }
    }

    private buildColdRoom(g: THREE.Group, w: number, d: number, occPct: number): void {
        const h = 2.25;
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

        const glassFront = new THREE.Mesh(new THREE.BoxGeometry(w - 0.22, h - 0.16, 0.08), this.matColdGlass);
        glassFront.position.set(0, h / 2, d / 2 - 0.05);
        g.add(glassFront);

        const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.14, d + 0.08), this.matColdWall);
        roof.position.set(0, h + 0.06, 0);
        roof.castShadow = true;
        g.add(roof);

        const chiller = new THREE.Mesh(new THREE.BoxGeometry(Math.min(1.2, w * 0.45), 0.38, Math.min(0.9, d * 0.4)), this.matDarkSteel);
        chiller.position.set(0, h + 0.32, 0);
        chiller.castShadow = true;
        g.add(chiller);

        if (occPct > 0) {
            const innerBox = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, 0.92, d * 0.52), this.matBoxes[2]);
            innerBox.position.set(0, 0.5, 0);
            g.add(innerBox);
        }
    }

    private buildSecureCage(g: THREE.Group, w: number, d: number, occPct: number): void {
        const h = 2.1;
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
            const cols = Math.max(2, Math.floor(w / 1.0));
            for (let i = 0; i < cols; i++) {
                const bx = -w / 2 + ((i + 0.5) * w) / cols;
                const box = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.74, Math.min(0.68, d * 0.55)), this.matBoxes[i % this.matBoxes.length]);
                box.position.set(bx, 0.46, 0);
                box.castShadow = true;
                g.add(box);
            }
        }
    }

    private buildDockZone(g: THREE.Group, w: number, d: number, isReceiving: boolean, occPct: number): void {
        const pad = new THREE.Mesh(
            new THREE.BoxGeometry(w, 0.05, d),
            isReceiving ? this.matGreenZone : this.matLimeZone
        );
        pad.position.y = 0.025;
        pad.receiveShadow = true;
        g.add(pad);

        const tableW = Math.min(1.75, w * 0.46);
        const table = new THREE.Mesh(new THREE.BoxGeometry(tableW, 0.8, 0.78), this.matWall);
        table.position.set(-w * 0.2, 0.42, 0);
        table.castShadow = true;
        g.add(table);

        if (occPct >= 0) {
            const pal = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.1, 0.85), this.matWood);
            pal.position.set(w * 0.22, 0.08, 0);
            g.add(pal);
            const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.62), this.matBoxes[0]);
            box.position.set(w * 0.22, 0.39, 0);
            box.castShadow = true;
            g.add(box);
        }
    }

    private buildForkliftLane(g: THREE.Group, w: number, d: number): void {
        const lane = new THREE.Mesh(
            new THREE.BoxGeometry(w, 0.016, d),
            new THREE.MeshStandardMaterial({ color: 0xc2ccd8, roughness: 0.88 })
        );
        lane.position.y = 0.008;
        g.add(lane);

        const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.022, d), this.matTape);
        stripeL.position.set(-w / 2 + 0.06, 0.013, 0);
        g.add(stripeL);
        const stripeR = stripeL.clone();
        stripeR.position.x = w / 2 - 0.06;
        g.add(stripeR);

        this.addMiniatureForklift(g);
    }

    private buildPartitionWall(g: THREE.Group, w: number, d: number): void {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 2.4, d), this.matWall);
        wall.position.y = 1.2;
        wall.castShadow = true;
        wall.receiveShadow = true;
        g.add(wall);

        const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.16, d + 0.04), this.matWallTrim);
        trim.position.y = 2.46;
        g.add(trim);
    }

    private addTargetBeacon(el: WarehouseElement, worldW: number, worldD: number): void {
        const cx = (el.x + el.w / 2) * CELL - worldW / 2;
        const cz = (el.y + el.h / 2) * CELL - worldD / 2;
        const baseY = el.type === 'rack' ? Math.max(2, el.levels || 4) * 0.76 + 1.55 : 3.25;

        const pinGroup = new THREE.Group();
        const cone = new THREE.Mesh(
            new THREE.ConeGeometry(0.36, 0.82, 16),
            new THREE.MeshStandardMaterial({ color: 0xb9ff66, emissive: 0x65a30d, emissiveIntensity: 0.6, roughness: 0.25 })
        );
        cone.rotation.x = Math.PI;
        pinGroup.add(cone);

        const badge = this.createLabelSprite(`BURADA · ${el.code}`, '', '#0b111c', '#B9FF66');
        badge.position.set(0, 0.82, 0);
        badge.scale.set(2.6, 0.84, 1);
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
            ctx.strokeStyle = 'rgba(255,255,255,0.24)';
            ctx.lineWidth = 3;
            ctx.stroke();

            ctx.fillStyle = textColor;
            ctx.font = '700 28px Inter, system-ui, sans-serif';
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
            this.ghostMesh = new THREE.Mesh(new THREE.BoxGeometry(ew, 1.85, ed), valid ? this.ghostValidMat : this.ghostInvalidMat);
            this.ghostGroup.add(this.ghostMesh);
        } else {
            this.ghostMesh.geometry.dispose();
            this.ghostMesh.geometry = new THREE.BoxGeometry(ew, 1.85, ed);
            this.ghostMesh.material = valid ? this.ghostValidMat : this.ghostInvalidMat;
        }
        this.ghostMesh.position.set(cx, 0.94, cz);
    };

    private onPointerUp = (e: PointerEvent): void => {
        const dx = Math.abs(e.clientX - this.pointerDownPos.x);
        const dy = Math.abs(e.clientY - this.pointerDownPos.y);
        if (dx > 6 || dy > 6) return;
        if (!this.camera || !this.currentState) return;

        this.updatePointer(e);

        if (this.currentState.designMode && this.currentState.placementSpec) {
            const cell = this.raycastFloorCell();
            if (cell) {
                this.callbacks.onFloorCellClick(cell.x, cell.y);
            }
            return;
        }

        this.raycaster.setFromCamera(this.pointer, this.camera);
        const hits = this.raycaster.intersectObjects(this.pickables, false);
        if (hits.length > 0) {
            const elId = hits[0].object.userData['elementId'] as string | undefined;
            if (elId) {
                this.callbacks.onSelectElement(elId);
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
        this.pmremEnv?.dispose();
        this.textures?.dispose();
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
