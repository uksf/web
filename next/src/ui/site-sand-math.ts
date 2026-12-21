import type { SiteSpec } from './site-sand-spec';

export type Cloud = {
    cap: number; hx: Float32Array; hy: Float32Array; ox: Float32Array; oy: Float32Array; px: Float32Array; py: Float32Array;
    x: Float32Array; y: Float32Array; spin: Float32Array; f: Float32Array; a: Float32Array; col: Uint8Array; live: Uint8Array;
};

export type Vortex = {
    x: number; y: number; core0: number; core: number; nu: number; life: number; age: number; spin: number; peak: number;
    strength: number; ux: number; uy: number;
};

export function sandRng(seed: number) {
    let a = (seed >>> 0) || 1;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function sandCloud(cap: number): Cloud {
    const f = () => new Float32Array(cap);
    return { cap, hx: f(), hy: f(), ox: f(), oy: f(), px: f(), py: f(), x: f(), y: f(), spin: f(), f: f(), a: f(), col: new Uint8Array(cap), live: new Uint8Array(cap) };
}

export function sandSmooth(u: number) {
    const k = Math.max(0, Math.min(1, u));
    return k * k * (3 - 2 * k);
}

export function sandRise(spec: SiteSpec, age: number) {
    const shape = spec.rampEase || 'out';
    if (shape === 'exp') return 1 - Math.exp(-age / (spec.tau || 110));
    const k = Math.max(0, Math.min(1, age / (spec.rampMs || 200)));
    if (shape === 'smooth') return sandSmooth(k);
    if (shape === 'quad') return 1 - (1 - k) * (1 - k);
    if (shape === 'cubic') return 1 - (1 - k) * (1 - k) * (1 - k);
    return Math.sin(k * 1.5707963267948966);
}

export function sandLimit(dx: number, dy: number, stats: { maxStep: number }) {
    const d = Math.hypot(dx, dy);
    const k = d > 6 ? 6 / d : 1;
    stats.maxStep = Math.max(stats.maxStep, d * k);
    return k;
}

export function sandVortex(v: Vortex, x: number, y: number, sec: number, gain: number) {
    if (v.strength <= 0.01) return null;
    const dx = x - v.x;
    const dy = y - v.y;
    const r2 = dx * dx + dy * dy;
    const rc2 = v.core * v.core;
    if (r2 > 9 * rc2) return null;
    const xi2 = r2 / rc2;
    const fall = xi2 < 1e-6 ? 1 : (1 - Math.exp(-xi2)) / xi2;
    const xi = Math.sqrt(xi2);
    let omega = v.strength / (0.6382 * v.core) * fall * v.spin * gain;
    if (xi > 1.6) omega *= sandSmooth((3 - xi) / 1.4);
    const a = omega * sec;
    const c = Math.cos(a);
    const s = Math.sin(a);
    return { x: v.x + c * dx - s * dy, y: v.y + s * dx + c * dy, omega };
}
