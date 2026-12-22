import { crestHash, crestNoise, crestSlot } from './crest-noise';
import { crestCloud, crestPlace, crestProf, crestTargets } from './crest-path';
import type { CrestSpec } from './crest-preset';

export type CrestSim = {
    spec: CrestSpec; seed: number; w: number; h: number; n: number; total: number; rx: number; ry: number; cy: number; wind: number;
    t: number; phase: string; inMs: number; formEnd: number; holdEnd: number; awayEnd: number; cycle: number; awayV: number;
    tx: Float32Array; ty: Float32Array; ox: Float32Array; oy: Float32Array; sz: Float32Array; al: Float32Array; lag: Float32Array;
    ph: Float32Array; pr: Float32Array; br: Float32Array; f0: Float32Array; land: Float32Array; release: Float32Array; av: Float32Array;
    x: Float32Array; y: Float32Array; opacity: Float32Array; mx: Float32Array; col: Uint8Array; kind: Uint8Array; dusty: Uint8Array;
    rgb: number[][]; minX: number; maxX: number;
};

function arrays(total: number) {
    const f = () => new Float32Array(total);
    return { tx: f(), ty: f(), ox: f(), oy: f(), sz: f(), al: f(), lag: f(), ph: f(), pr: f(), br: f(), f0: f(), land: f(), release: f(), av: f(), x: f(), y: f(), opacity: f(), mx: f() };
}

export function crestCreate(spec: CrestSpec, seed: number, w: number, h: number): CrestSim {
    const pts = crestTargets(spec);
    const n = pts.length / 2;
    const sandN = Math.round(spec.sandN);
    const dustN = Math.round(spec.dustN);
    const total = n + sandN + dustN;
    const visH = h * spec.ovalH;
    const ry = visH * 0.5 / 0.78;
    const rx = visH * spec.ovalL * 0.5 / 0.84;
    const sim: CrestSim = {
        spec, seed, w, h, n, total, rx, ry, cy: h * 0.45, wind: Math.min(250, Math.max(120, spec.wind)), t: 0, phase: 'in',
        inMs: spec.storm, formEnd: spec.storm + spec.form, holdEnd: 0, awayEnd: 0, cycle: 0, awayV: 0, ...arrays(total),
        col: new Uint8Array(total), kind: new Uint8Array(total), dusty: new Uint8Array(total),
        rgb: spec.palette.map(c => [1, 3, 5].map(k => Number.parseInt(c.slice(k, k + 2), 16))), minX: Infinity, maxX: -Infinity
    };
    sim.holdEnd = sim.formEnd + spec.hold;
    sim.awayEnd = sim.holdEnd + spec.away;
    sim.cycle = sim.awayEnd + spec.wait;
    const need = (w + rx * 2.3 + spec.fade) / ((sim.formEnd - 180) / 1000);
    if (need > sim.wind) sim.wind = Math.min(250, need);
    for (let i = 0; i < n; i++) {
        sim.tx[i] = w / 2 + pts[i * 2]!;
        sim.ty[i] = h * 0.45 + pts[i * 2 + 1]!;
        sim.minX = Math.min(sim.minX, sim.tx[i]!);
        sim.maxX = Math.max(sim.maxX, sim.tx[i]!);
    }
    for (let i = 0; i < total; i++) seedGrain(sim, i, n, sandN, seed, rx, ry);
    crestFit(sim);
    for (let i = 0; i < n; i++) sim.av[i] *= sim.awayV;
    for (let i = 0; i < total; i++) {
        const p = crestPlace(sim, i, 0);
        sim.x[i] = p[0];
        sim.y[i] = p[1];
        sim.opacity[i] = p[2];
        sim.mx[i] = p[3];
    }
    mark(sim);
    return sim;
}

function seedGrain(sim: CrestSim, i: number, n: number, sandN: number, seed: number, rx: number, ry: number) {
    const kind = i < n ? 0 : i < n + sandN ? 1 : 2;
    const h1 = crestHash(i, seed);
    const h2 = crestHash(i + 19, seed ^ 0x51ed);
    const h3 = crestHash(i + 37, seed ^ 0x7a3);
    const slot = crestSlot(i, seed ^ 0xabc, rx, ry, sim.spec.fuzz);
    if (!kind && slot[0]! < 0) slot[0] *= -0.5;
    sim.kind[i] = kind;
    sim.ox[i] = slot[0]!;
    sim.oy[i] = slot[1]!;
    sim.dusty[i] = kind === 2 ? 1 : 0;
    sim.ph[i] = h3 * 6.2832;
    sim.lag[i] = kind >= 2 ? 12 + h1 * 80 : h2 * 10;
    sim.br[i] = 0.84 + h1 * 0.3;
    sim.sz[i] = sim.dusty[i] ? 0.6 + h2 * 0.75 : 1.1 + h1 * 1.2;
    sim.al[i] = sim.dusty[i] ? 0.2 + h3 * 0.6 : 0.22 + 0.78 * Math.pow(h2, 1.3);
    sim.pr[i] = crestProf(sim, i, slot[0]!, slot[1]!);
    if (kind === 2) sim.ox[i] -= rx * (0.02 + h1 * 0.04);
    sim.col[i] = (h3 * sim.rgb.length) | 0;
    if (kind) { sim.f0[i] = sim.land[i] = sim.release[i] = Infinity; sim.av[i] = sim.wind * (kind === 2 ? 0.84 : 1); return; }
    const enter = Math.max(0, (rx * 1.02 - slot[0]! + 8) / sim.wind * 1000);
    const stagger = (crestHash(i, seed ^ 0x333) - 0.5) * 320;
    let f0 = Math.max(enter + 40, (sim.tx[i]! - slot[0]! + rx * 1.02 - 24) / sim.wind * 1000 + stagger);
    let p = crestCloud(sim, i, f0);
    let dist = Math.hypot(p[0] - sim.tx[i]!, p[1] - sim.ty[i]!);
    let fly = Math.max(780, dist / 145 * 1000);
    if (f0 + fly > sim.formEnd - 24) f0 = Math.max(enter, sim.formEnd - 24 - fly);
    p = crestCloud(sim, i, f0);
    dist = Math.hypot(p[0] - sim.tx[i]!, p[1] - sim.ty[i]!);
    fly = Math.max(780, dist / 145 * 1000);
    sim.f0[i] = f0;
    sim.land[i] = Math.min(sim.formEnd - 16, f0 + fly);
    const xn = (sim.tx[i]! - sim.minX) / Math.max(1, sim.maxX - sim.minX);
    const ragged = (crestNoise(sim.ty[i]! / sim.h * 2.5, seed + 313) - 0.5) * 1.0 + (crestHash(i, seed ^ 0x911) - 0.5) * 1.7;
    sim.release[i] = Math.max(sim.holdEnd + 20, sim.holdEnd + 60 + xn * sim.spec.erode + ragged * sim.spec.jitter);
    sim.av[i] = 0.9 + h1 * 0.2;
}

function crestFit(sim: CrestSim) {
    const cap = 5.5 * 1000 / (1.1 * 16.7);
    for (let guard = 0; guard < 8; guard++) {
        let need = 60;
        let short = false;
        for (let i = 0; i < sim.n; i++) {
            const cruise = sim.awayEnd - sim.release[i]! - 225;
            if (cruise < 400) { short = true; continue; }
            const slow = (sim.w + 14 - sim.tx[i]! + 36) * 1000 / (0.9 * cruise);
            if (slow > need) need = slow;
        }
        if (!short && need <= cap) { sim.awayV = need * 1.08; return; }
        const grow = short ? 500 : Math.ceil(sim.spec.away * (need / cap - 1) + 240);
        sim.spec = { ...sim.spec, away: sim.spec.away + grow };
        sim.awayEnd = sim.holdEnd + sim.spec.away;
        sim.cycle = sim.awayEnd + sim.spec.wait;
    }
    sim.awayV = cap;
}

function mark(sim: CrestSim) {
    const t = sim.t;
    sim.phase = t < sim.inMs ? 'in' : t < sim.formEnd ? 'form' : t < sim.holdEnd ? 'hold' : t < sim.awayEnd ? 'away' : 'wait';
}

export function crestStep(sim: CrestSim, dt: number) {
    let left = Math.max(0, Math.min(34, dt));
    while (left > 0.05) {
        const d = Math.min(16.7, left);
        const t1 = sim.t + d;
        for (let i = 0; i < sim.total; i++) {
            const p = crestPlace(sim, i, t1);
            sim.x[i] = p[0];
            sim.y[i] = p[1];
            sim.opacity[i] = p[2];
            sim.mx[i] = p[3];
        }
        sim.t = t1;
        mark(sim);
        left -= d;
    }
}

export function crestSettle(sim: CrestSim) {
    sim.t = (sim.formEnd + sim.holdEnd) / 2;
    for (let i = 0; i < sim.total; i++) {
        if (i < sim.n) { sim.x[i] = sim.tx[i]!; sim.y[i] = sim.ty[i]!; sim.opacity[i] = 1; sim.mx[i] = 1; }
        else sim.opacity[i] = 0;
    }
    mark(sim);
}
