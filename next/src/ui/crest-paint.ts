import type { CrestSim } from './crest-sim';

function add(acc: Float32Array, q: number, cr: number, cg: number, cb: number, s: number, w: number) {
    acc[q] += cr * s * w;
    acc[q + 1] += cg * s * w;
    acc[q + 2] += cb * s * w;
    acc[q + 3] += s * w;
}

function capsule(acc: Float32Array, W: number, H: number, x0: number, y0: number, x1: number, y1: number, rad: number, cr: number, cg: number, cb: number, s: number) {
    const minx = Math.max(0, Math.floor(Math.min(x0, x1) - rad));
    const maxx = Math.min(W - 1, Math.ceil(Math.max(x0, x1) + rad));
    const miny = Math.max(0, Math.floor(Math.min(y0, y1) - rad));
    const maxy = Math.min(H - 1, Math.ceil(Math.max(y0, y1) + rad));
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len2 = dx * dx + dy * dy || 1;
    const r2 = rad * rad;
    for (let py = miny; py <= maxy; py++) for (let px = minx; px <= maxx; px++) {
        const t = Math.max(0, Math.min(1, ((px + 0.5 - x0) * dx + (py + 0.5 - y0) * dy) / len2));
        const ox = px + 0.5 - (x0 + dx * t);
        const oy = py + 0.5 - (y0 + dy * t);
        const d2 = ox * ox + oy * oy;
        if (d2 > r2) continue;
        const u = Math.sqrt(d2) / rad;
        add(acc, (py * W + px) * 4, cr, cg, cb, s, u < 0.62 ? 1 : (1 - u) / 0.38);
    }
}

export function crestPaint(ctx: CanvasRenderingContext2D, sim: CrestSim, ratio: number) {
    const r = ratio || 1;
    const W = Math.round(sim.w * r);
    const H = Math.round(sim.h * r);
    const image = ctx.createImageData(W, H);
    const data = image.data;
    const acc = new Float32Array(W * H * 4);
    const pale = [236, 214, 170];
    const gold = sim.spec.gold;
    for (let i = 0; i < sim.total; i++) {
        if (sim.opacity[i]! <= 0.004) continue;
        const kind = sim.kind[i]!;
        const dust = sim.dusty[i] === 1;
        const k = kind === 0 ? sim.mx[i]! : 0;
        const size = sim.sz[i]! + (sim.spec.grain - sim.sz[i]!) * k;
        const c = sim.rgb[sim.col[i]!]!;
        const b = sim.br[i]!;
        const sr = dust ? c[0]! * 0.42 + pale[0]! * 0.58 : c[0]! * b;
        const sg = dust ? c[1]! * 0.42 + pale[1]! * 0.58 : c[1]! * b;
        const sb = dust ? c[2]! * 0.42 + pale[2]! * 0.58 : c[2]! * b;
        const lit = 0.97 + (b - 0.84) * 0.2;
        const cr = sr + (gold[0]! * lit - sr) * k;
        const cg = sg + (gold[1]! * lit - sg) * k;
        const cb = sb + (gold[2]! * lit - sb) * k;
        const s = sim.opacity[i]! * (sim.al[i]! + (1 - sim.al[i]!) * k) * (dust ? sim.spec.dustA : 0.92);
        if (kind === 0) {
            const rad = Math.max(0.7, size * r * 0.58);
            const cx = sim.x[i]! * r;
            const cy = sim.y[i]! * r;
            if (i + 1 < sim.n && sim.kind[i + 1] === 0 && sim.opacity[i + 1]! > 0.004) {
                const x2 = sim.x[i + 1]! * r;
                const y2 = sim.y[i + 1]! * r;
                if (Math.hypot(x2 - cx, y2 - cy) < sim.spec.spacing * r * 1.8) {
                    const j = i + 1;
                    const kj = sim.mx[j]!;
                    const size2 = sim.sz[j]! + (sim.spec.grain - sim.sz[j]!) * kj;
                    const s2 = sim.opacity[j]! * (sim.al[j]! + (1 - sim.al[j]!) * kj) * 0.92;
                    capsule(acc, W, H, cx, cy, x2, y2, Math.max(rad, size2 * r * 0.58), cr, cg, cb, Math.min(s, s2));
                }
            }
            capsule(acc, W, H, cx, cy, cx, cy, rad, cr, cg, cb, s);
            continue;
        }
        const span = Math.max(1, Math.round(size * r));
        const px0 = Math.floor(sim.x[i]! * r);
        const py0 = Math.floor(sim.y[i]! * r);
        for (let dy = 0; dy < span; dy++) for (let dx = 0; dx < span; dx++) {
            const px = px0 + dx;
            const py = py0 + dy;
            if (px < 0 || py < 0 || px >= W || py >= H) continue;
            add(acc, (py * W + px) * 4, cr, cg, cb, s, 1);
        }
    }
    for (let p = 0; p < W * H; p++) {
        const q = p * 4;
        const a = acc[q + 3]!;
        if (a <= 0) continue;
        data[q] = acc[q]! / a;
        data[q + 1] = acc[q + 1]! / a;
        data[q + 2] = acc[q + 2]! / a;
        data[q + 3] = 255 * (1 - Math.exp(-a * 1.35));
    }
    ctx.putImageData(image, 0, 0);
}
