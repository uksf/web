import { age, blow, follow, freshTrail, wind, type Vortex } from './sand-wind';

export type SandBoard = {
    w: number;
    h: number;
    c: string[];
    p: number[];
};

function coverOrigin(canvas: HTMLCanvasElement, box: DOMRect, scale: number, board: SandBoard) {
    const [px, py] = getComputedStyle(canvas).objectPosition.split(' ').map(part => (Number.parseFloat(part) || 0) / 100);
    return [(box.width - board.w * scale) * (px ?? 0.5), (box.height - board.h * scale) * (py ?? 0.5)];
}

export function mountSand(canvas: HTMLCanvasElement, board: SandBoard, colours: string[], host: Element) {
    const d = board.p;
    const n = d.length / 5;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = board.w * dpr;
    canvas.height = board.h * dpr;
    const g = canvas.getContext('2d');
    if (!g) return () => undefined;
    g.scale(dpr, dpr);
    const hx = new Float32Array(n), hy = new Float32Array(n), x = new Float32Array(n), y = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        hx[i] = x[i] = d[i * 5];
        hy[i] = y[i] = d[i * 5 + 1];
    }
    const grains = { hx, hy, x, y, vx: new Float32Array(n), vy: new Float32Array(n) };
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const trail = freshTrail();
    let vortices: Vortex[] = [], raf = 0, last = 0, shown = -1;

    const draw = () => {
        g.clearRect(0, 0, board.w, board.h);
        let col = -1;
        for (let i = 0; i < n; i++) {
            const c = d[i * 5 + 4];
            if (c !== col) { g.fillStyle = colours[c]; col = c; }
            const s = d[i * 5 + 2] / 10;
            g.globalAlpha = d[i * 5 + 3] / 100;
            g.fillRect(x[i] - s / 2, y[i] - s / 2, s, s);
        }
        g.globalAlpha = 1;
    };

    const count = () => {
        if (vortices.length !== shown) canvas.dataset.vortices = String((shown = vortices.length));
    };

    const step = (now: number) => {
        const dt = last ? Math.min(wind.maxStep, Math.max(0.25, (now - last) / (1000 / 60))) : 1;
        last = now;
        vortices = age(vortices, dt);
        const busy = blow(grains, vortices, dt, board.w, board.h);
        draw();
        count();
        raf = busy || vortices.length ? requestAnimationFrame(step) : 0;
    };

    const wake = () => { if (!raf) { last = 0; raf = requestAnimationFrame(step); } };
    const move = (e: PointerEvent) => {
        if (still) return;
        const box = canvas.getBoundingClientRect();
        const scale = Math.max(box.width / board.w, box.height / board.h);
        const [ox, oy] = coverOrigin(canvas, box, scale, board);
        follow(trail, (e.clientX - box.left - ox) / scale, (e.clientY - box.top - oy) / scale, vortices);
        count();
        wake();
    };
    const leave = () => { Object.assign(trail, freshTrail()); };
    host.addEventListener('pointermove', move as EventListener);
    host.addEventListener('pointerdown', move as EventListener);
    host.addEventListener('pointerleave', leave);
    draw();
    count();
    return () => {
        cancelAnimationFrame(raf);
        raf = 0;
        host.removeEventListener('pointermove', move as EventListener);
        host.removeEventListener('pointerdown', move as EventListener);
        host.removeEventListener('pointerleave', leave);
    };
}
