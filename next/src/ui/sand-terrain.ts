import { sandRng } from './site-sand-math';
import type { SandField } from './site-sand-spec';

const width = 880;
const height = 764;
const spacing = 4;
const contours = 14;
const lineWidth = 4.2;
const looseGrains = 1700;

type Hill = { x: number; y: number; rx: number; ry: number; cos: number; sin: number; rise: number };

function hill(x: number, y: number, rx: number, ry: number, angle: number, rise: number): Hill {
    return { x, y, rx, ry, cos: Math.cos(angle), sin: Math.sin(angle), rise };
}

function lift(at: Hill, x: number, y: number): number {
    const dx = x - at.x;
    const dy = y - at.y;
    const u = (dx * at.cos + dy * at.sin) / at.rx;
    const v = (dy * at.cos - dx * at.sin) / at.ry;
    return at.rise * Math.exp(-(u * u + v * v) / 2);
}

function range(rand: () => number): Hill[] {
    const between = (a: number, b: number) => a + (b - a) * rand();
    const summit = hill(between(300, 640), between(220, 420), between(90, 170), between(70, 120), between(0, 3.1), 0.5);
    const heading = between(0, 6.28);
    const spurs = Array.from({ length: 4 }, (_, index) => {
        const angle = heading + index * 1.57 + between(-0.6, 0.6);
        const reach = between(170, 380);
        return hill(summit.x + Math.cos(angle) * reach, summit.y + Math.sin(angle) * reach, between(70, 160), between(45, 95), angle + between(-0.8, 0.8), between(0.16, 0.4));
    });
    const knolls = Array.from({ length: 34 }, () => hill(between(-40, width + 40), between(-40, height + 40), between(35, 85), between(35, 85), 0, between(-0.1, 0.12)));
    return [summit, ...spurs, ...knolls];
}

export function sandTerrain(seed: number): SandField {
    const rand = sandRng(seed);
    const hills = range(rand);
    const elevation = (x: number, y: number) => hills.reduce((sum, at) => sum + lift(at, x, y), 0.12);
    const columns = Math.ceil(width / spacing);
    const rows = Math.ceil(height / spacing);
    const heights = Array.from({ length: columns * rows }, (_, index) => elevation((index % columns) * spacing, Math.floor(index / columns) * spacing));
    const lowest = Math.min(...heights);
    const highest = Math.max(...heights);
    const p: number[] = [];
    heights.forEach((value, index) => {
        const x = index % columns;
        const y = Math.floor(index / columns);
        const across = heights[y * columns + Math.min(x + 1, columns - 1)]! - heights[y * columns + Math.max(x - 1, 0)]!;
        const down = heights[Math.min(y + 1, rows - 1) * columns + x]! - heights[Math.max(y - 1, 0) * columns + x]!;
        const slope = Math.hypot(across, down) / (2 * spacing);
        const level = (value - lowest) / (highest - lowest);
        const step = (highest - lowest) / contours;
        const past = ((level * contours + 0.5) % 1) * step;
        if (past > lineWidth * slope && level < 0.985) return;
        const wander = rand() < 0.3 ? 1 : 0;
        p.push(x * spacing + wander, y * spacing + wander, Math.round(13 + 9 * level), Math.round(30 + 51 * level), 0);
    });
    for (let grain = 0; grain < looseGrains; grain++) p.push(Math.floor(rand() * width), Math.floor(rand() * height), 10, 25, 0);
    return { w: width, h: height, c: ['#e2cd9f'], p };
}
