import { sandLimit, sandRise, sandSmooth, sandVortex, type Cloud, type Vortex } from './site-sand-math';
import type { SandPointer } from './site-sand-pointer';
import type { SiteSpec } from './site-sand-spec';

export type MoveWorld = {
    spec: SiteSpec; p: SandPointer; vortices: Vortex[]; t: number; motionAt: number; phase: number[]; stats: { maxStep: number };
};

export function moveGrains(world: MoveWorld, grains: Cloud, i: number, dt: number, homeDrift: boolean) {
    const { spec, p } = world;
    const sec = dt / 1000;
    let hdx = 0;
    let hdy = 0;
    if (homeDrift && spec.drift > 0) {
        const speed = spec.drift;
        const t = world.t / 1000;
        hdx = speed * (1 + 0.25 * Math.sin(grains.hy[i]! * 0.008 + t * 0.4 + world.phase[0]!)) * grains.f[i]! * sec;
        hdy = speed * 0.18 * Math.sin(grains.hx[i]! * 0.006 + t * 0.3 + world.phase[1]!) * grains.f[i]! * sec;
        grains.hx[i] += hdx;
        grains.hy[i] += hdy;
    }
    let qx = grains.x[i]!;
    let qy = grains.y[i]!;
    let omega = 0;
    for (const v of world.vortices) {
        const hit = sandVortex(v, qx, qy, sec, grains.f[i]!);
        if (!hit) continue;
        qx = hit.x;
        qy = hit.y;
        omega += hit.omega;
    }
    const twx = qx - grains.x[i]!;
    const twy = qy - grains.y[i]!;
    const wake = vacuum(world, grains.x[i]!, grains.y[i]!);
    const act = Math.min(1, Math.abs(omega) / spec.actRef);
    if (act > 0.02) grains.spin[i] += (omega - grains.spin[i]!) * (1 - Math.exp(-dt / 250)) * act;
    else grains.spin[i] *= Math.exp(-dt / spec.spinMemory);
    const turn = Math.max(-spec.turnCap, Math.min(spec.turnCap, grains.spin[i]! * spec.turn));
    const keep = 1 - spec.release * act;
    const pull = 1000 / spec.homeMs;
    const ox = grains.ox[i]!;
    const oy = grains.oy[i]!;
    const rx = keep * (-ox * pull - oy * turn);
    const ry = keep * (-oy * pull + ox * turn);
    const rs = Math.hypot(rx, ry);
    const rk = rs > spec.returnCap ? spec.returnCap / rs : 1;
    const held = 1 / (1 + Math.pow(Math.hypot(ox, oy) / spec.offsetCap, 6));
    let nx = ox + twx * held + rx * rk * sec + wake[0] * sec;
    let ny = oy + twy * held + ry * rk * sec + wake[1] * sec;
    const reach = Math.hypot(nx, ny);
    const room = spec.offsetCap * 0.6;
    if (reach > spec.offsetCap) {
        const k = (spec.offsetCap + room * Math.tanh((reach - spec.offsetCap) / room)) / reach;
        nx *= k;
        ny *= k;
    }
    const dx = nx - ox;
    const dy = ny - oy;
    const s = sandLimit(hdx + dx, hdy + dy, world.stats);
    grains.ox[i] += dx * s - hdx * (1 - s);
    grains.oy[i] += dy * s - hdy * (1 - s);
    grains.px[i] = grains.x[i]!;
    grains.py[i] = grains.y[i]!;
    grains.x[i] = grains.hx[i]! + grains.ox[i]!;
    grains.y[i] = grains.hy[i]! + grains.oy[i]!;
}

function vacuum(world: MoveWorld, x: number, y: number): [number, number] {
    const { spec, p } = world;
    const gain = world.motionAt < 0 ? 0 : sandRise(spec, world.t - world.motionAt);
    const pull = (spec.vacuum || 0) * gain;
    const reach = spec.vacuumReach || 40;
    if (pull <= 0 || p.away || Math.hypot(p.vx, p.vy) < 30) return [0, 0];
    const bx = x - p.x;
    const by = y - p.y;
    const along = bx * p.dx + by * p.dy;
    if (along >= 0 || along < -reach) return [0, 0];
    const nx = p.dy;
    const ny = -p.dx;
    const lat = bx * nx + by * ny;
    const half = reach * 0.55;
    if (Math.abs(lat) > half) return [0, 0];
    const k = sandSmooth(-along / 10) * sandSmooth((reach + along) / 16) * sandSmooth(1 - Math.abs(lat) / half);
    const push = pull * k;
    const s = lat < 0 ? -1 : 1;
    return [p.dx * push - nx * s * push * 0.55, p.dy * push - ny * s * push * 0.55];
}
