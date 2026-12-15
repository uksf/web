import { writeFileSync } from 'node:fs';

const palette = ['#a08a62', '#e2cd9f', '#c9bfab', '#a39880', '#b89a68'];
const weights = [0.32, 0.2, 0.18, 0.18, 0.12];
const boards = { page: [1440, 1208, 15000], 'page-phone': [375, 1764, 5200], 'page-out': [375, 1862, 5500] } as const;

function prng(seed: number) {
    return () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function field(random: () => number) {
    const waves = Array.from({ length: 5 }, () => ({ fx: (random() - 0.5) / 260, fy: (random() - 0.5) / 260, phase: random() * Math.PI * 2 }));
    const angle = -0.2 + random() * 0.1, cos = Math.cos(angle), sin = Math.sin(angle);
    return (x: number, y: number) => {
        const along = x * cos + y * sin, across = -x * sin + y * cos;
        const patch = waves.reduce((sum, w) => sum + Math.sin(x * w.fx * 6.28 + y * w.fy * 6.28 + w.phase), 0) / waves.length;
        const warp = Math.sin(along / 210) * 26 + Math.sin(along / 77 + 1.3) * 7 + patch * 30;
        const band = Math.pow(0.5 + 0.5 * Math.sin(((across + warp) / 150) * Math.PI * 2), 2.4);
        const ripple = 0.75 + 0.25 * Math.sin(((across + warp * 0.5) / 13) * Math.PI * 2);
        return Math.min(1, 0.03 + band * ripple * (0.4 + 0.6 * (0.5 + patch)));
    };
}

function pick(random: () => number) {
    let r = random();
    for (let i = 0; i < weights.length; i++) if ((r -= weights[i]!) < 0) return i;
    return 0;
}

function board(w: number, h: number, n: number, seed: number) {
    const random = prng(seed);
    const density = field(random);
    const grains: number[][] = [];
    while (grains.length < n) {
        const x = random() * w, y = random() * h, at = density(x, y);
        if (random() > at) continue;
        const clump = random() < 0.25 ? 2 + Math.floor(random() * 2) : 1;
        for (let k = 0; k < clump && grains.length < n; k++) {
            const gx = Math.min(w, Math.max(0, x + (k ? (random() - 0.5) * 3 : 0)));
            const gy = Math.min(h, Math.max(0, y + (k ? (random() - 0.5) * 3 : 0)));
            const haze = random() < 0.2;
            const size = haze ? Math.round(18 + 12 * random()) : Math.round(5 + 10 * Math.pow(random(), 2.2));
            const alpha = haze ? Math.round(4 + 7 * at) : Math.round(7 + 18 * at * random() + 5 * random());
            grains.push([Math.round(gx * 10) / 10, Math.round(gy * 10) / 10, size, alpha, pick(random)]);
        }
    }
    grains.sort((a, b) => a[4]! - b[4]!);
    return { w, h, c: palette, p: grains.flat() };
}

const out = Object.fromEntries(Object.entries(boards).map(([name, [w, h, n]], index) => [name, board(w, h, n, 7919 * (index + 1))]));
writeFileSync(new URL('../src/sand-dust.json', import.meta.url), JSON.stringify(out));
