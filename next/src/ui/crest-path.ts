import { crestOutline } from './crest-outline';
import { crestHash, crestNoise, crestRim, crestSmooth } from './crest-noise';
import type { CrestSpec } from './crest-preset';

export function crestGust(s: number, v: number, kick?: number) {
    const acc = kick || 1600;
    return s <= 0 ? 0 : v * (s < acc ? s * s / (2 * acc) : s - acc / 2) / 1000;
}

export function crestAlong(loop: number[], closed: boolean) {
    const n = loop.length / 2;
    const segs = closed ? n : n - 1;
    const cum = [0];
    for (let i = 0; i < segs; i++) {
        const j = (i + 1) % n;
        cum.push(cum[i]! + Math.hypot(loop[j * 2]! - loop[i * 2]!, loop[j * 2 + 1]! - loop[i * 2 + 1]!));
    }
    const len = cum[segs]!;
    const at = (s: number) => {
        const u = closed ? ((s % len) + len) % len : Math.max(0, Math.min(len, s));
        let seg = 0;
        while (seg < segs - 1 && cum[seg + 1]! < u) seg++;
        const j = (seg + 1) % n;
        const d = Math.max(1e-6, cum[seg + 1]! - cum[seg]!);
        const f = Math.min(1, (u - cum[seg]!) / d);
        return [loop[seg * 2]! + (loop[j * 2]! - loop[seg * 2]!) * f, loop[seg * 2 + 1]! + (loop[j * 2 + 1]! - loop[seg * 2 + 1]!) * f];
    };
    return { len, at };
}

export function crestFair(loop: number[], closed: boolean) {
    const curve = crestAlong(loop, closed);
    if (curve.len < 1 || loop.length < 48) return loop;
    const steps = Math.max(12, Math.ceil(curve.len / 0.8));
    const pts: number[][] = [];
    for (let i = 0; i < (closed ? steps : steps + 1); i++) pts.push(curve.at(i / steps * curve.len));
    for (let pass = 0; pass < 2; pass++) {
        const next = pts.map((p, i) => {
            const a = pts[(i - 1 + pts.length) % pts.length]!;
            const c = pts[(i + 1) % pts.length]!;
            return [(a[0]! + 2 * p[0]! + c[0]!) / 4, (a[1]! + 2 * p[1]! + c[1]!) / 4];
        });
        for (let i = 0; i < pts.length; i++) pts[i] = next[i]!;
    }
    const flat: number[] = [];
    for (const p of pts) flat.push(p[0]!, p[1]!);
    return flat;
}

export function crestIn(loop: number[], x: number, y: number) {
    let n = 0;
    const m = loop.length / 2;
    for (let i = 0; i < m; i++) {
        const ax = loop[i * 2]!;
        const ay = loop[i * 2 + 1]!;
        const bx = loop[((i + 1) % m) * 2]!;
        const by = loop[((i + 1) % m) * 2 + 1]!;
        if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) n++;
    }
    return n % 2 === 1;
}

export function crestTargets(spec: CrestSpec) {
    const out: number[] = [];
    const open = crestOutline.open || [];
    const scroll = crestOutline.loops[2];
    crestOutline.loops.forEach((loop, li) => {
        const closed = open.indexOf(li) < 0;
        const path = crestFair(loop, closed);
        const curve = crestAlong(path, closed);
        if (curve.len < 0.5) return;
        const count = Math.max(closed ? 4 : 2, Math.round(curve.len / spec.spacing));
        const places = closed ? count : count + 1;
        for (let row = 0; row < spec.rows; row++) {
            const off = (row - (spec.rows - 1) / 2) * spec.rowGap;
            for (let j = 0; j < places; j++) {
                const s = j / count * curve.len;
                const p = curve.at(s);
                const q = curve.at(s + Math.min(1.6, curve.len * 0.04));
                const dx = q[0]! - p[0]!;
                const dy = q[1]! - p[1]!;
                const nl = Math.hypot(dx, dy) || 1;
                const x = p[0]! - dy / nl * off;
                const y = p[1]! + dx / nl * off;
                if (!closed && scroll && crestIn(scroll, x, y)) continue;
                out.push(x, y);
            }
        }
    });
    return out;
}

export function crestCloud(sim: { rx: number; wind: number; cy: number; ox: Float32Array; oy: Float32Array; lag: Float32Array; ph: Float32Array; kind: Uint8Array; spec: CrestSpec }, i: number, t: number) {
    const slow = sim.kind[i] === 2 ? 0.94 : 1;
    const tt = t - sim.lag[i]!;
    const rip = crestRip(sim, i, t, sim.kind[i] === 2 ? sim.spec.dustRip : sim.spec.ripple);
    return [-sim.rx * 1.02 + sim.wind * slow * tt / 1000 + sim.ox[i]! + rip[0], sim.cy + sim.oy[i]! + rip[1]];
}

export function crestRip(sim: { oy: Float32Array; ph: Float32Array }, i: number, t: number, amp: number) {
    const s = t * 0.001;
    const y = sim.oy[i]!;
    const ph = sim.ph[i]!;
    return [amp * Math.sin(y * 0.05 + s * 0.8 + ph), amp * Math.cos(y * 0.031 + s * 0.55 + ph * 1.3)];
}

export function crestEdge(sim: { spec: CrestSpec; w: number }, x: number) {
    const f = sim.spec.fade;
    if (x <= 0 || x >= sim.w) return 0;
    return crestSmooth(Math.min(1, x / f)) * crestSmooth(Math.min(1, (sim.w - x) / f));
}

export function crestProf(sim: { spec: CrestSpec; rx: number; ry: number; seed: number }, i: number, x: number, y: number) {
    const fuzz = sim.spec.fuzz;
    const ex = x / sim.rx;
    const ey = y / sim.ry;
    const rim = crestRim(Math.atan2(ey, ex), sim.seed ^ 0xabc);
    const r = Math.sqrt(ex * ex + ey * ey) / rim + (crestNoise(y * 0.04 + x * 0.013, sim.seed + (i % 48)) - 0.5) * fuzz * 0.5;
    if (r >= 1) return 0;
    const soft = Math.pow(1 - crestSmooth((r - (1 - fuzz)) / fuzz), 1.6);
    const core = 0.6 + 0.4 * crestSmooth(1 - r);
    const clump = crestSmooth(((crestNoise(x / sim.rx * 2.6 + y / sim.ry * 0.7 + 3.1, sim.seed + 71) + crestNoise(x / sim.rx * 1.2 - y / sim.ry * 1.4 + 8.7, sim.seed + 113)) / 2 - 0.32) / 0.36);
    return soft * core * (1 - sim.spec.clump + sim.spec.clump * clump);
}

export function crestPlace(sim: CrestSimPlace, i: number, t: number): [number, number, number, number] {
    const kind = sim.kind[i]!;
    const on = kind === 0;
    const haze = sim.spec.haze;
    if (on && t >= sim.land[i]! && t < sim.release[i]!) return [sim.tx[i]!, sim.ty[i]!, 1, 1];
    if (on && t >= sim.release[i]!) {
        const tau = t - sim.release[i]!;
        const loose = crestSmooth(tau / 700);
        const g = crestGust(tau, sim.av[i]!, 450) + (sim.lag[i]! / 5 - 1) * 30 * loose;
        const lift = (sim.ph[i]! / 6.2832 - 0.5) * 32 * loose;
        const rip = crestRip(sim, i, t, sim.spec.ripple);
        const x = sim.tx[i]! + g + rip[0];
        const y = sim.ty[i]! + lift + rip[1];
        return [x, y, crestEdge(sim, x), 1 - crestSmooth(tau / 550)];
    }
    if (on && t >= sim.f0[i]!) {
        const span = Math.max(1, sim.land[i]! - sim.f0[i]!);
        const s = crestSmooth(Math.min(1, (t - sim.f0[i]!) / span));
        const p = crestCloud(sim, i, sim.f0[i]!);
        const x = p[0] + (sim.tx[i]! - p[0]) * s;
        const y = p[1] + (sim.ty[i]! - p[1]) * s;
        const bright = crestSmooth(Math.max(0, (s - 0.62) / 0.38));
        return [x, y, (haze * sim.pr[i]! + (1 - haze * sim.pr[i]!) * bright) * (s > 0.94 ? 1 : crestEdge(sim, x)), crestSmooth((s - 0.45) / 0.55)];
    }
    const p = crestCloud(sim, i, t);
    let a = (on ? haze : haze * (kind === 2 ? 0.8 : 0.74)) * sim.pr[i]! * crestEdge(sim, p[0]);
    if (!on && t > sim.formEnd - 700) {
        const u = (t - (sim.formEnd - 700)) / 700;
        a *= u >= 1 ? 0 : 1 - crestSmooth(u);
    }
    return [p[0], p[1], a, 0];
}

type CrestSimPlace = {
    kind: Uint8Array; spec: CrestSpec; land: Float32Array; release: Float32Array; tx: Float32Array; ty: Float32Array; av: Float32Array;
    lag: Float32Array; ph: Float32Array; f0: Float32Array; pr: Float32Array; rx: number; wind: number; cy: number; ox: Float32Array;
    oy: Float32Array; w: number; formEnd: number;
};
