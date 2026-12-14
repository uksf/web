export type Gust = { p: number; dur: number; speed: number; r: number };

export type SandBoard = {
    w: number;
    h: number;
    c: string[];
    p: number[];
    g?: Partial<Gust>;
};

const slowSparseGust: Gust = { p: 0.002, dur: 260, speed: 0.2, r: 80 };
const noiseScale = 0.025;
const returnCurve = 0.5;
const steering = 0.04;
const snapDistance = 0.4;
const settledFrames = 5;
const away = -1e4;

function coverOrigin(canvas: HTMLCanvasElement, box: DOMRect, scale: number, board: SandBoard) {
    const [px, py] = getComputedStyle(canvas).objectPosition.split(' ').map(part => (Number.parseFloat(part) || 0) / 100);
    return [(box.width - board.w * scale) * (px ?? 0.5), (box.height - board.h * scale) * (py ?? 0.5)];
}

export function mountSand(canvas: HTMLCanvasElement, board: SandBoard, colours: string[], host: Element) {
    const G = { ...slowSparseGust, ...board.g };
    const d = board.p;
    const n = d.length / 5;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = board.w * dpr;
    canvas.height = board.h * dpr;
    const g = canvas.getContext('2d');
    if (!g) return () => undefined;
    g.scale(dpr, dpr);
    const hx = new Float32Array(n), hy = new Float32Array(n), x = new Float32Array(n), y = new Float32Array(n);
    const vx = new Float32Array(n), vy = new Float32Array(n), loose = new Float32Array(n), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        hx[i] = x[i] = d[i * 5];
        hy[i] = y[i] = d[i * 5 + 1];
    }
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let mx = away, my = away, raf = 0, idle = 0, t = 0;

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

    const gust = (i: number) => {
        if (loose[i] <= 0 && mx > -1e3) {
            const dx = x[i] - mx, dy = y[i] - my;
            if (dx * dx + dy * dy < G.r * G.r && Math.random() < G.p) {
                loose[i] = G.dur * (0.6 + Math.random() * 0.8);
                seed[i] = Math.random() * Math.PI * 2;
            }
        }
        let tx: number, ty: number;
        if (loose[i] > 0) {
            loose[i] -= 1;
            const a = seed[i] + Math.sin(x[i] * noiseScale + t * 0.01) * 2 + Math.cos(y[i] * noiseScale - t * 0.013) * 2;
            tx = Math.cos(a) * G.speed;
            ty = Math.sin(a) * G.speed;
        } else {
            const dx = hx[i] - x[i], dy = hy[i] - y[i], dist = Math.hypot(dx, dy);
            if (dist < snapDistance) { x[i] = hx[i]; y[i] = hy[i]; vx[i] = vy[i] = 0; return; }
            const s = Math.min(G.speed, 0.04 + dist * 0.03), bend = Math.sin(t * 0.006 + i * 1.7) * returnCurve * Math.min(1, dist / 30);
            tx = (dx / dist) * s - (dy / dist) * bend * s;
            ty = (dy / dist) * s + (dx / dist) * bend * s;
        }
        vx[i] += (tx - vx[i]) * steering;
        vy[i] += (ty - vy[i]) * steering;
    };

    const step = () => {
        t += 1;
        let busy = 0;
        for (let i = 0; i < n; i++) {
            gust(i);
            x[i] += vx[i];
            y[i] += vy[i];
            if (loose[i] > 0 || x[i] !== hx[i] || y[i] !== hy[i]) busy += 1;
        }
        idle = busy ? 0 : idle + 1;
        draw();
        raf = idle > settledFrames && mx < -1e3 ? 0 : requestAnimationFrame(step);
    };

    const wake = () => { if (!raf && !still) { idle = 0; raf = requestAnimationFrame(step); } };
    const move = (e: PointerEvent) => {
        const box = canvas.getBoundingClientRect();
        const scale = Math.max(box.width / board.w, box.height / board.h);
        const [ox, oy] = coverOrigin(canvas, box, scale, board);
        mx = (e.clientX - box.left - ox) / scale;
        my = (e.clientY - box.top - oy) / scale;
        wake();
    };
    const leave = () => { mx = my = away; wake(); };
    host.addEventListener('pointermove', move as EventListener);
    host.addEventListener('pointerdown', move as EventListener);
    host.addEventListener('pointerleave', leave);
    draw();
    return () => {
        cancelAnimationFrame(raf);
        raf = 0;
        host.removeEventListener('pointermove', move as EventListener);
        host.removeEventListener('pointerdown', move as EventListener);
        host.removeEventListener('pointerleave', leave);
    };
}
