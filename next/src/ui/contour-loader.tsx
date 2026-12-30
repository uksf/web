import { LoaderCanvas, type LoaderScene } from './loader-canvas';
import { clamp, dot, noise, seededRandom, smooth } from './loader-math';

type Grain = { x: number; y: number; level: number; slopeX: number; slopeY: number; miss: number; age: number; life: number; pace: number; size: number; colour: string };
type Field = (x: number, y: number) => number;

const sand = ['#c9a86a', '#d2b27a', '#e4d4ae', '#f0cc80', '#bf9c60'];
const lowest = 0.16;
const spacing = 0.055;
const levels = 15;
const cell = 5;
const mapPace = 0.35;
const grainPace = 7;
const crossings: Record<number, [number, number][]> = {
    1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 0], [1, 2]], 6: [[0, 2]], 7: [[3, 2]],
    8: [[2, 3]], 9: [[0, 2]], 10: [[0, 1], [2, 3]], 11: [[1, 2]], 12: [[1, 3]], 13: [[0, 1]], 14: [[3, 0]]
};
const major = (level: number) => level % 4 === 0;

function landAt(time: number): Field {
    const drift = time * 0.00016;
    return (x, y) => noise(x * 0.0125 + 11.2 + drift, y * 0.0142 + 4.4 + drift * 0.6) * 0.78 + noise(x * 0.0283 - drift * 0.8 + 26.6, y * 0.0283 + 16.7) * 0.22;
}

function drawLines(g: CanvasRenderingContext2D, land: Field, fade: Field, halfWidth: number, halfHeight: number, weight: number) {
    const columns = Math.ceil(2 * halfWidth / cell);
    const rows = Math.ceil(2 * halfHeight / cell);
    const heights = new Float32Array((columns + 1) * (rows + 1));
    for (let row = 0; row <= rows; row++) for (let column = 0; column <= columns; column++) heights[row * (columns + 1) + column] = land(column * cell - halfWidth, row * cell - halfHeight);
    const paths = Array.from({ length: levels * 4 }, () => new Path2D());
    for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
        const x = column * cell - halfWidth;
        const y = row * cell - halfHeight;
        const strength = fade(x, y);
        if (strength < 0.05) continue;
        const at = row * (columns + 1) + column;
        const a = heights[at]!, b = heights[at + 1]!, c = heights[at + columns + 2]!, d = heights[at + columns + 1]!;
        const top = Math.min(levels - 1, Math.floor((Math.max(a, b, c, d) - lowest) / spacing));
        for (let level = Math.max(0, Math.ceil((Math.min(a, b, c, d) - lowest) / spacing)); level <= top; level++) {
            const value = lowest + level * spacing;
            const pairs = crossings[Number(a > value) | Number(b > value) << 1 | Number(c > value) << 2 | Number(d > value) << 3];
            if (!pairs) continue;
            const along = (from: number, to: number) => cell * (value - from) / (to - from);
            const point = (edge: number): [number, number] => edge === 0 ? [x + along(a, b), y] : edge === 1 ? [x + cell, y + along(b, c)] : edge === 2 ? [x + along(d, c), y + cell] : [x, y + along(a, d)];
            const path = paths[level * 4 + Math.min(3, Math.floor(strength * 4))]!;
            for (const [from, to] of pairs) { path.moveTo(...point(from)); path.lineTo(...point(to)); }
        }
    }
    g.lineCap = 'round';
    paths.forEach((path, i) => {
        const bold = major(Math.floor(i / 4));
        g.globalAlpha = (i % 4 + 0.6) / 3.6 * (bold ? 0.475 : 0.25);
        g.strokeStyle = bold ? '#e0c27a' : '#c9a86a';
        g.lineWidth = (bold ? 1.3 : 0.8) * weight;
        g.stroke(path);
    });
}

function settle(grain: Grain, land: Field, furthest: number) {
    const height = land(grain.x, grain.y);
    grain.slopeX = land(grain.x + 1, grain.y) - height;
    grain.slopeY = land(grain.x, grain.y + 1) - height;
    const gap = (lowest + grain.level * spacing - height) / (grain.slopeX ** 2 + grain.slopeY ** 2 + 2e-6);
    grain.miss = Math.hypot(grain.slopeX * gap, grain.slopeY * gap);
    const pull = gap * Math.min(1, furthest / (grain.miss || 1));
    grain.x += grain.slopeX * pull;
    grain.y += grain.slopeY * pull;
}

const contourScene: LoaderScene = (width, height) => {
    const random = seededRandom(Math.floor(Math.random() * 2147483646) + 1);
    const start = random() * 400000;
    const scale = clamp(Math.sqrt(width * height) / 380, 1, 1.8);
    const weight = 1 / Math.sqrt(scale);
    const halfWidth = width / scale / 2;
    const halfHeight = height * 0.88 / scale / 2;
    const fade: Field = (x, y) => smooth(1.12 - Math.hypot(x / halfWidth, y / halfHeight));
    const place = (land: Field): Grain => {
        const x = (random() - 0.5) * 2 * halfWidth;
        const y = (random() - 0.5) * 2 * halfHeight;
        const level = Math.round((land(x, y) - lowest) / spacing);
        const grain: Grain = {
            x, y, level, slopeX: 0, slopeY: 0, miss: 0, age: 0, life: 5000 + random() * 5000,
            pace: 0.6 + random() * 0.8, size: 0.9 + random() * 0.8, colour: sand[Math.floor(random() * sand.length)]!
        };
        for (let i = 0; i < 5; i++) settle(grain, land, 9);
        return grain;
    };
    const opening = landAt(start);
    const grains = Array.from({ length: Math.min(6500, Math.round(halfWidth * halfHeight * 0.18)) }, () => {
        const grain = place(opening);
        grain.age = random() * grain.life;
        return grain;
    });
    return (g, time, step) => {
        const land = landAt(start + time * mapPace);
        g.translate(width / 2, height * 0.45);
        g.scale(scale, scale);
        drawLines(g, land, fade, halfWidth, halfHeight, weight);
        for (let i = 0; i < grains.length; i++) {
            let grain = grains[i]!;
            grain.age += step;
            if (grain.age > grain.life || grain.miss > 14 && grain.age > 300) grain = grains[i] = place(land);
            const steep = Math.hypot(grain.slopeX, grain.slopeY) + 1e-5;
            const walk = grainPace * grain.pace * step / 1000 / steep;
            grain.x -= grain.slopeY * walk;
            grain.y += grain.slopeX * walk;
            settle(grain, land, 3);
            const bold = major(grain.level);
            const alpha = fade(grain.x, grain.y) * smooth(grain.age / 700) * smooth((grain.life - grain.age) / 900) * smooth(1 - (grain.miss - 3) / 8);
            dot(g, grain.x, grain.y, grain.size * (bold ? 1.15 : 0.9) * weight, bold ? '#f0cc80' : grain.colour, alpha * (bold ? 1 : 0.78));
        }
    };
};

export const ContourLoader = ({ className }: { className?: string }) => <LoaderCanvas scene={contourScene} name="contours" className={className} />;
