export const wind = {
    maxVortices: 3,
    spacing: 120,
    radius: 85,
    reach: 2.4,
    spin: 0.02,
    inward: 0.12,
    lift: 0.22,
    carry: 0.3,
    travel: 0.35,
    grow: 30,
    holdMin: 40,
    holdMax: 80,
    decay: 60,
    grip: 0.07,
    spring: 0.006,
    damping: 0.155,
    maxOffset: 70,
    settle: 0.25,
    rest: 0.05,
    maxStep: 3,
};

export type Vortex = { x: number; y: number; ux: number; uy: number; spin: number; age: number; hold: number; e: number };

export type Trail = { x: number; y: number; ux: number; uy: number; travelled: number; on: boolean };

export const freshTrail = (): Trail => ({ x: 0, y: 0, ux: 0, uy: 0, travelled: wind.spacing, on: false });

const smooth = (t: number) => {
    const c = Math.min(1, Math.max(0, t));
    return c * c * (3 - 2 * c);
};

function envelope(v: Vortex) {
    if (v.age < wind.grow) return smooth(v.age / wind.grow);
    if (v.age < wind.grow + v.hold) return 1;
    return 1 - smooth((v.age - wind.grow - v.hold) / wind.decay);
}

export function follow(trail: Trail, x: number, y: number, vortices: Vortex[]) {
    if (trail.on) {
        const dx = x - trail.x, dy = y - trail.y, dist = Math.hypot(dx, dy);
        if (dist > 0) {
            trail.ux += (dx / dist - trail.ux) * 0.3;
            trail.uy += (dy / dist - trail.uy) * 0.3;
        }
        trail.travelled += dist;
    }
    trail.on = true;
    trail.x = x;
    trail.y = y;
    if (trail.travelled < wind.spacing || vortices.length >= wind.maxVortices) return;
    trail.travelled = 0;
    const size = Math.hypot(trail.ux, trail.uy) || 1;
    vortices.push({ x, y, ux: trail.ux / size, uy: trail.uy / size, spin: Math.random() < 0.5 ? -1 : 1, age: 0, hold: wind.holdMin + Math.random() * (wind.holdMax - wind.holdMin), e: 0 });
}

export function age(vortices: Vortex[], dt: number) {
    for (const v of vortices) {
        v.age += dt;
        v.x += v.ux * wind.travel * dt;
        v.y += v.uy * wind.travel * dt;
        v.e = envelope(v);
    }
    return vortices.filter(v => v.age < wind.grow + v.hold + wind.decay);
}

export type Grains = { hx: Float32Array; hy: Float32Array; x: Float32Array; y: Float32Array; vx: Float32Array; vy: Float32Array };

export function blow(s: Grains, vortices: Vortex[], dt: number, w: number, h: number) {
    const r2 = wind.radius * wind.radius, cut = r2 * wind.reach * wind.reach, max2 = wind.maxOffset * wind.maxOffset;
    let busy = 0;
    for (let i = 0; i < s.x.length; i++) {
        let x = s.x[i]!, y = s.y[i]!, vx = s.vx[i]!, vy = s.vy[i]!;
        let tx = 0, ty = 0, pull = 0;
        for (const v of vortices) {
            const dx = x - v.x, dy = y - v.y, d2 = dx * dx + dy * dy;
            if (d2 > cut) continue;
            const f = v.e * Math.exp(-d2 / r2), d = Math.sqrt(d2) + 1e-3;
            tx += f * (-dy * wind.spin * v.spin - (dx / d) * wind.inward + v.ux * wind.carry);
            ty += f * (dx * wind.spin * v.spin - (dy / d) * wind.inward + v.uy * wind.carry - wind.lift);
            pull += f;
        }
        const hx = s.hx[i]!, hy = s.hy[i]!;
        if (pull === 0 && x === hx && y === hy) continue;
        const g = Math.min(1, pull), free = 1 - g;
        vx += ((tx - vx) * wind.grip * g + (wind.spring * (hx - x) - wind.damping * vx) * free) * dt;
        vy += ((ty - vy) * wind.grip * g + (wind.spring * (hy - y) - wind.damping * vy) * free) * dt;
        x += vx * dt;
        y += vy * dt;
        const ox = x - hx, oy = y - hy, o2 = ox * ox + oy * oy;
        if (o2 > max2) {
            const k = wind.maxOffset / Math.sqrt(o2);
            x = hx + ox * k;
            y = hy + oy * k;
        }
        x = Math.min(w, Math.max(0, x));
        y = Math.min(h, Math.max(0, y));
        if (pull === 0 && Math.abs(x - hx) < wind.settle && Math.abs(y - hy) < wind.settle && Math.abs(vx) < wind.rest && Math.abs(vy) < wind.rest) {
            x = hx;
            y = hy;
            vx = vy = 0;
        } else busy += 1;
        s.x[i] = x;
        s.y[i] = y;
        s.vx[i] = vx;
        s.vy[i] = vy;
    }
    return busy;
}
