import { sandCloud, sandRise, sandRng, sandSmooth, type Vortex } from './site-sand-math';
import { moveGrains } from './site-sand-move';
import { sandPointer, type SandPointer } from './site-sand-pointer';
import { drawField, drawMap, type MappedGrains } from './site-sand-draw';
import type { SandField, SandHero, SiteSpec } from './site-sand-spec';

const light = ['#e6d3a6', '#d9c08a', '#efe0bb', '#cdb688', '#dcc79a'];

export type SiteSand = {
    p: SandPointer; step: (dt: number) => void; draw: (g: CanvasRenderingContext2D) => void;
    tint: (colour?: string) => void; calmOnly: boolean; fade: number; w: number; h: number;
};

export function siteSandSim(spec: SiteSpec, seed: number, w: number, h: number, hero: SandHero | null, field: SandField | null, home: SandField | null, manual: boolean): SiteSand {
    const rand = sandRng(seed);
    const between = (a: number, b: number) => a + (b - a) * rand();
    const p = sandPointer(w, h, seed, manual);
    const phase = [rand() * 6.283, rand() * 6.283];
    const src = field?.p ?? null;
    const srcN = src ? src.length / 5 : 0;
    const copies = field ? (spec.pageScale || 1) : 0;
    const bgN = field ? srcN * copies : Math.round(spec.density * w * h / 1e6);
    const cap = bgN + (spec.dustCap || 0);
    const grains = sandCloud(cap);
    const natural = field ? field.c : light;
    let palette = natural;
    if (field && src) {
        const sx = w / field.w;
        const sy = h / field.h;
        for (let copy = 0; copy < copies; copy++) for (let i = 0; i < srcN; i++) {
            const k = copy * srcN + i;
            const j = i * 5;
            const jx = copy ? (rand() - 0.5) * 8 : 0;
            const jy = copy ? (rand() - 0.5) * 8 : 0;
            grains.hx[k] = grains.x[k] = grains.px[k] = src[j]! * sx + jx;
            grains.hy[k] = grains.y[k] = grains.py[k] = src[j + 1]! * sy + jy;
            grains.f[k] = between(0.6, 1.3);
            grains.a[k] = src[j + 3]! / 100;
            grains.col[k] = src[j + 4]! % palette.length;
            grains.live[k] = 1;
        }
    } else for (let i = 0; i < bgN; i++) {
        grains.hx[i] = grains.x[i] = grains.px[i] = rand() * w;
        grains.hy[i] = grains.y[i] = grains.py[i] = rand() * h;
        grains.f[i] = between(0.6, 1.3);
        grains.a[i] = between(0.05, 0.14);
        grains.col[i] = Math.floor(rand() * 5);
        grains.live[i] = 1;
    }
    const mapped = mapGrains(spec, hero, home);
    const vortices: Vortex[] = [];
    const stats = { maxStep: 0, frames: 0 };
    const sim: SiteSand = { p, step: () => undefined, draw: () => undefined, tint: () => undefined, calmOnly: false, fade: 1, w, h };
    let side = rand() < 0.5 ? 1 : -1;
    let shedClock = rand();
    let wasFast = false;
    let lastX = p.x;
    let lastY = p.y;
    let moving = false;
    let motionAt = -1;
    let t = 0;
    const world = () => ({ spec, p, vortices, t, motionAt, phase, stats });
    const crowded = (x: number, y: number, core: number) => vortices.some(v => v.age < v.life * 0.6 && Math.hypot(v.x - x, v.y - y) < spec.spacing * Math.max(core, v.core));
    const shed = () => {
        const core = spec.core * between(0.9, 1.1);
        const at = place(core);
        const life = spec.life * between(0.9, 1.1);
        const growNow = spec.coreGrow || 1.35;
        const ax = at.x - p.x;
        const ay = at.y - p.y;
        const ad = Math.hypot(ax, ay) || 1;
        const out = spec.out * between(0.85, 1.15);
        vortices.push({
            x: at.x, y: at.y, core0: core, core, nu: (growNow * growNow - 1) * core * core / (4 * life), life, age: 0, spin: at.spin,
            peak: spec.swirl * between(spec.peak[0], spec.peak[1]), strength: 0, ux: ax / ad * out - p.dx * spec.back * p.energy, uy: ay / ad * out - p.dy * spec.back * p.energy
        });
    };
    const place = (core: number) => {
        const tx = p.dx;
        const ty = p.dy;
        const fast = moving || Math.hypot(p.vx, p.vy) > 20;
        let best: [number, number] | null = null;
        for (let k = 0; k < 6 && !best; k++) {
            let x: number;
            let y: number;
            if (!fast) {
                const a = rand() * 6.283;
                const r = between(8, 18);
                x = p.x + Math.cos(a) * r;
                y = p.y + Math.sin(a) * r;
            } else {
                if (rand() < spec.flip) side = -side;
                const lateral = between(spec.birth[0], spec.birth[1]) * side;
                x = p.x + ty * lateral + tx * between(-8, -2);
                y = p.y - tx * lateral + ty * between(-8, -2);
            }
            if (!crowded(x, y, core) || k === 5) best = [x, y];
        }
        const at = best ?? [p.x, p.y];
        return { x: at[0], y: at[1], spin: tx * (at[1] - p.y) - ty * (at[0] - p.x) < 0 ? -1 : 1 };
    };
    sim.step = dt => {
        const jumped = Math.hypot(p.x - lastX, p.y - lastY);
        t += dt;
        p.step(dt);
        const nowMoving = Math.hypot(p.vx, p.vy) > 20 || jumped > 1.5;
        const started = nowMoving && !wasFast;
        moving = nowMoving;
        if (started) { motionAt = t; if (shedClock < 1) shedClock = 1; }
        wasFast = Math.hypot(p.vx, p.vy) > 12 || jumped > 1.5;
        lastX = p.x;
        lastY = p.y;
        sim.fade = p.away || sim.calmOnly ? Math.max(0, sim.fade - dt / spec.leaveFade) : Math.min(1, sim.fade + dt / spec.leaveFade);
        const sec = dt / 1000;
        for (const v of vortices) {
            v.age += dt;
            v.x += v.ux * sec;
            v.y += v.uy * sec;
            v.ux *= Math.exp(-dt / spec.coast);
            v.uy *= Math.exp(-dt / spec.coast);
            v.core = Math.sqrt(v.core0 * v.core0 + 4 * v.nu * v.age);
            v.strength = v.peak * sandRise(spec, v.age) * sandSmooth((1 - v.age / v.life) / spec.rampOut) * sim.fade * (v.core0 / v.core);
        }
        for (let k = vortices.length - 1; k >= 0; k--) if (vortices[k]!.age >= vortices[k]!.life) vortices.splice(k, 1);
        if (!sim.calmOnly && !p.away && (!manual || p.real)) {
            const rate = nowMoving ? spec.shedRate : spec.stillRate;
            if (!started) shedClock += rate * sec;
            while (shedClock >= 1) { shed(); shedClock -= 1 + (rand() - 0.5) * spec.jitter; }
        }
        const live = world();
        for (let i = 0; i < cap; i++) {
            if (!grains.live[i]) continue;
            moveGrains(live, grains, i, dt, true);
            if (i >= bgN) continue;
            let wrap = false;
            if (grains.hx[i]! > w + 12) { grains.hx[i] = -10; grains.hy[i] = rand() * h; wrap = true; }
            else if (grains.hx[i]! < -16) { grains.hx[i] = w + 10; grains.hy[i] = rand() * h; wrap = true; }
            if (grains.hy[i]! > h + 12) { grains.hy[i] = -10; wrap = true; }
            else if (grains.hy[i]! < -12) { grains.hy[i] = h + 10; wrap = true; }
            if (wrap) { grains.ox[i] = grains.oy[i] = grains.spin[i] = 0; grains.x[i] = grains.px[i] = grains.hx[i]!; grains.y[i] = grains.py[i] = grains.hy[i]!; }
        }
        if (mapped) for (let i = 0; i < mapped.n; i++) moveGrains(live, mapped, i, dt, false);
        stats.frames++;
    };
    sim.tint = colour => {
        palette = colour ? natural.map(() => colour) : natural;
        if (mapped && home) mapped.colours = colour ? home.c.map(() => colour) : home.c;
    };
    sim.draw = g => {
        g.clearRect(0, 0, w, h);
        drawField(g, grains, bgN, palette, spec, 0, 0, w, h);
        if (mapped && hero) drawMap(g, mapped, hero.x, hero.y);
    };
    return sim;
}

function mapGrains(spec: SiteSpec, hero: SandHero | null, home: SandField | null): MappedGrains | null {
    if (!hero || !home || spec.mapGrains === 0) return null;
    const d = home.p;
    const n = d.length / 5;
    const grains = sandCloud(n);
    const sx = hero.w / home.w;
    const sy = hero.h / home.h;
    for (let i = 0; i < n; i++) {
        grains.hx[i] = grains.x[i] = grains.px[i] = hero.x + d[i * 5]! * sx;
        grains.hy[i] = grains.y[i] = grains.py[i] = hero.y + d[i * 5 + 1]! * sy;
        grains.f[i] = spec.stir;
        grains.live[i] = 1;
    }
    return { ...grains, n, d, colours: home.c };
}
