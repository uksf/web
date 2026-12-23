import type { SiteSand } from './site-sand-sim';

function axis(part: string | undefined) {
    if (!part || part === 'center') return 0.5;
    if (part === 'left' || part === 'top') return 0;
    if (part === 'right' || part === 'bottom') return 1;
    const n = Number.parseFloat(part);
    return Number.isFinite(n) ? n / 100 : 0.5;
}

function canvasPoint(canvas: HTMLCanvasElement, event: PointerEvent) {
    const box = canvas.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    const inside = x >= 0 && y >= 0 && x <= box.width && y <= box.height;
    if (Math.abs(box.width - canvas.width) < 1 && Math.abs(box.height - canvas.height) < 1) return { x, y, inside };
    const parts = getComputedStyle(canvas).objectPosition.split(' ');
    const scale = Math.max(box.width / canvas.width, box.height / canvas.height) || 1;
    const ox = (box.width - canvas.width * scale) * axis(parts[0]);
    const oy = (box.height - canvas.height * scale) * axis(parts[1] ?? parts[0]);
    return { x: (x - ox) / scale, y: (y - oy) / scale, inside };
}

function follow(sim: SiteSand, canvas: HTMLCanvasElement, event: PointerEvent) {
    const now = performance.now();
    const at = canvasPoint(canvas, event);
    if (!at.inside) { sim.p.away = sim.p.real; return; }
    const dt = sim.p.lastReal ? now - sim.p.lastReal : 16;
    if (!sim.p.real || sim.p.away) { sim.p.real = true; sim.p.away = false; sim.p.x = at.x; sim.p.y = at.y; sim.p.vx = sim.p.vy = 0; }
    else sim.p.move(at.x, at.y, dt);
    sim.p.lastReal = now;
}

export function bindSandPointer(canvas: HTMLCanvasElement, getSim: () => SiteSand | null) {
    const host = canvas.closest('[data-px-host]') ?? document;
    const move = (event: Event) => {
        const sim = getSim();
        if (sim) follow(sim, canvas, event as PointerEvent);
    };
    const leave = () => {
        const sim = getSim();
        if (sim?.p.real) sim.p.away = true;
    };
    host.addEventListener('pointerdown', move);
    host.addEventListener('pointerleave', leave);
    host.addEventListener('pointermove', move);
    return () => {
        host.removeEventListener('pointerdown', move);
        host.removeEventListener('pointerleave', leave);
        host.removeEventListener('pointermove', move);
    };
}

export function runSand(canvas: HTMLCanvasElement, sim: SiteSand, still: boolean) {
    const g = canvas.getContext('2d');
    if (!g) return { halt: () => undefined, redraw: () => undefined };
    const paint = () => sim.draw(g);
    if (still) {
        sim.calmOnly = true;
        sim.fade = 0;
        sim.p.energy = 0;
        sim.p.away = true;
        sim.p.step = () => undefined;
        paint();
        canvas.dataset.ready = '1';
        return { halt: () => undefined, redraw: paint };
    }
    let raf = 0;
    let last = 0;
    let stopped = false;
    const frame = (now: number) => {
        if (stopped) return;
        const dt = last ? Math.min(33, now - last) : 16.7;
        last = now;
        sim.step(dt);
        paint();
        raf = requestAnimationFrame(frame);
    };
    paint();
    canvas.dataset.ready = '1';
    raf = requestAnimationFrame(frame);
    return { halt: () => { stopped = true; cancelAnimationFrame(raf); }, redraw: paint };
}

export function sandSeed() {
    return Math.floor(Math.random() * 2147483646) + 1;
}
