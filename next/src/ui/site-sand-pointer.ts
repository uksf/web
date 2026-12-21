import { sandRng } from './site-sand-math';

export type SandPointer = {
    x: number; y: number; vx: number; vy: number; dx: number; dy: number; energy: number; real: boolean; away: boolean;
    t: number; lastReal: number; move: (x: number, y: number, dt: number) => void; step: (dt: number) => void;
};

export function sandPointer(w: number, h: number, seed: number, manual: boolean): SandPointer {
    const rand = sandRng(seed ^ 0x2545f491);
    const phase = [rand() * 6.283, rand() * 6.283, rand() * 6.283];
    const p: SandPointer = {
        x: w * 0.5, y: h * 0.5, vx: 0, vy: 0, dx: 1, dy: 0, energy: 0, real: false, away: false, t: 0, lastReal: 0,
        move: () => undefined, step: () => undefined
    };
    let scriptT = rand() * 20000;
    const script = (dt: number) => {
        const pace = Math.max(0, Math.min(1, 0.55 + 1.3 * Math.sin(p.t * 0.00085 + phase[2]!)));
        scriptT += dt * pace;
        return [
            w * (0.5 + 0.4 * Math.sin(scriptT * 0.00023 + phase[0]!) + 0.06 * Math.sin(scriptT * 0.0011)),
            h * (0.5 + 0.38 * Math.sin(scriptT * 0.00031 + phase[1]!) + 0.05 * Math.cos(scriptT * 0.0013))
        ];
    };
    p.move = (x, y, dt) => {
        const sec = Math.max(dt, 1) / 1000;
        const k = 1 - Math.exp(-dt / 90);
        p.vx += ((x - p.x) / sec - p.vx) * k;
        p.vy += ((y - p.y) / sec - p.vy) * k;
        p.x = x;
        p.y = y;
    };
    p.step = dt => {
        p.t += dt;
        if (!p.real) {
            if (manual) return;
            const at = script(dt);
            p.move(at[0]!, at[1]!, dt);
        } else {
            p.vx *= Math.exp(-dt / 120);
            p.vy *= Math.exp(-dt / 120);
        }
        const speed = Math.hypot(p.vx, p.vy);
        const target = p.away ? 0 : Math.min(1, speed / 260);
        if (speed > 20) { p.dx = p.vx / speed; p.dy = p.vy / speed; }
        p.energy += (target - p.energy) * (1 - Math.exp(-dt / (target > p.energy ? 160 : 900)));
    };
    return p;
}
