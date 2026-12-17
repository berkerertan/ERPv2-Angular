/**
 * Multifo KOBİ ERP — Merkezi Güvenlik & Veri Sızıntısı Önleme Yardımcıları
 * - HTML / XSS kaçışı ve parça sanitizasyonu
 * - CSV / Excel Formül Enjeksiyonu (DDE) koruması
 * - URL protokol doğrulaması
 * - Bearer token origin kontrolü
 * - Çıkış / Yedekleme localStorage veri hijyeni
 */

const FORMULA_TRIGGER_RE = /^[\t\r\n]*[=+\-@]/;
const PURE_NUMBER_RE = /^-?\d+([.,]\d+)?$/;

const UI_PREFERENCE_KEYS = new Set([
    'multifo_theme',
    'multifo_sidebar_collapsed',
    'multifo_lang',
    'multifo_density'
]);

const SENSITIVE_BACKUP_EXCLUSION_RE = /(token|secret|password|passwd|auth|session|oauth|pkce|verifier|multifo_user)/i;

/** HTML özel karakterlerini güvenli entity'lere dönüştürür (XSS koruması). */
export function escapeHtml(value: unknown): string {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * E-posta şablonu vb. HTML parçalarından çalıştırılabilir script, iframe,
 * tehlikeli etiketler, inline event handler (on*=) ve javascript: URL'lerini temizler.
 */
export function sanitizeHtmlFragment(html: string): string {
    if (!html) return '';
    return html
        .replace(/<\s*(script|iframe|object|embed|applet|base|meta|link|form)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
        .replace(/<\s*(script|iframe|object|embed|applet|base|meta|link|form)[^>]*\/?\s*>/gi, '')
        .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
        .replace(/(href|src|action|xlink:href)\s*=\s*(["'])\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^"']*\2/gi, '$1=$2#$2')
        .replace(/(href|src|action|xlink:href)\s*=\s*(?:javascript|vbscript):[^\s>]+/gi, '$1="#"');
}

/** Sadece güvenli URL protokollerine (http, https veya göreli /) izin verir. */
export function sanitizeUrl(url?: string | null): string {
    if (!url) return '#';
    const trimmed = url.trim();
    if (!trimmed) return '#';
    if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
        return trimmed;
    }
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            return trimmed;
        }
    } catch {
        return '#';
    }
    return '#';
}

/**
 * CSV hücresini RFC-4180 uyumlu kaçırır ve Excel/Calc Formül Enjeksiyonu (DDE)
 * tetikleyicilerini (=, +, -, @, TAB, CR) etkisizleştirir.
 * Saf negatif sayısal değerler (-1250.50 gibi) bozulmadan korunur.
 */
export function sanitizeCsvCell(value: unknown): string {
    if (value === null || value === undefined) return '""';
    if (typeof value === 'number') {
        return Number.isFinite(value) ? `"${value}"` : '""';
    }
    let text = String(value);
    const trimmed = text.trim();
    if (trimmed && FORMULA_TRIGGER_RE.test(trimmed) && !PURE_NUMBER_RE.test(trimmed)) {
        text = `'${text}`;
    }
    return `"${text.replace(/"/g, '""')}"`;
}

/** UTF-8 BOM'lu ve formül enjeksiyonuna karşı korumalı CSV metni üretir. */
export function buildSafeCsv(headers: string[], rows: unknown[][], delimiter = ';'): string {
    const lines = [
        headers.map(h => sanitizeCsvCell(h)).join(delimiter),
        ...rows.map(row => row.map(cell => sanitizeCsvCell(cell)).join(delimiter))
    ];
    return '\uFEFF' + lines.join('\n');
}

/** Hazır satır dizisinden gelen CSV içeriğindeki her hücreyi formül enjeksiyonuna karşı korur. */
export function sanitizeCsvDocument(rawCsv: string, delimiter = ';'): string {
    const cleaned = rawCsv.replace(/^\uFEFF/, '');
    const safeLines = cleaned.split(/\r?\n/).map(line =>
        line.split(delimiter).map(cell => {
            const unquoted = cell.startsWith('"') && cell.endsWith('"')
                ? cell.slice(1, -1).replace(/""/g, '"')
                : cell;
            return sanitizeCsvCell(unquoted);
        }).join(delimiter)
    );
    return '\uFEFF' + safeLines.join('\n');
}

/**
 * Bearer token'ın yalnızca güvenilir API origin'ine (göreli yollar veya
 * environment.apiUrl) gönderilmesini garanti eder; 3. parti URL sızıntısını önler.
 */
export function isSameApiOrigin(requestUrl: string, apiBaseUrl: string): boolean {
    if (!requestUrl) return false;
    const trimmed = requestUrl.trim();
    // Göreli uygulama/proxy istekleri (/api/...) güvenlidir; protocol-relative (//evil.com) reddedilir.
    if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
        return true;
    }
    if (!/^https?:\/\//i.test(trimmed)) {
        return !trimmed.startsWith('//') && !/^[a-z][a-z0-9+.-]*:/i.test(trimmed);
    }
    if (!apiBaseUrl) {
        return false;
    }
    try {
        const reqOrigin = new URL(trimmed).origin;
        const apiOrigin = new URL(apiBaseUrl).origin;
        return reqOrigin === apiOrigin;
    } catch {
        return false;
    }
}

/** JSON yedeğine dahil edilmeye uygun (token/oturum/kimlik içermeyen) localStorage anahtarı mı? */
export function isSafeBackupKey(key: string): boolean {
    if (!key || !key.startsWith('multifo_')) return false;
    return !SENSITIVE_BACKUP_EXCLUSION_RE.test(key);
}

/** Çıkışta (logout) temizlenmesi gereken kiracı/ERP önbellek anahtarı mı? */
export function isSensitiveTenantStorageKey(key: string): boolean {
    if (!key || (!key.startsWith('multifo_') && !key.startsWith('stoknet_'))) return false;
    return !UI_PREFERENCE_KEYS.has(key);
}

/**
 * Gerçek bir 3 parçalı JWT içindeki role claim'ini okur.
 * localStorage['multifo_user'] manipülasyonuyla yetki yükseltmeyi (role spoofing) engellemek için kullanılır.
 */
export function extractJwtRole(token: string | null | undefined): string | null {
    if (!token) return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    try {
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
        const payload = JSON.parse(atob(padded)) as Record<string, unknown>;
        const raw =
            payload['role'] ??
            payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] ??
            payload['roles'];
        if (typeof raw === 'string' && raw.trim()) return raw.trim();
        if (Array.isArray(raw) && typeof raw[0] === 'string') return raw[0].trim();
        return null;
    } catch {
        return null;
    }
}

/** Zamanlama saldırılarına (timing side-channel) karşı sabit zamanlı string karşılaştırması. */
export function constantTimeEqual(a: string | null | undefined, b: string | null | undefined): boolean {
    if (!a || !b || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
        diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return diff === 0;
}

/** OWASP ASVS uyumlu şifre karmaşıklık kontrolü: en az 8 karakter, büyük/küçük harf ve rakam. */
export function isStrongPassword(password: string | null | undefined): boolean {
    if (!password || password.length < 8) return false;
    return /[A-Z]/.test(password) && /[a-z]/.test(password) && /\d/.test(password);
}
