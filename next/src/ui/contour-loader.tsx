import { LoaderCanvas, type LoaderScene } from './loader-canvas';
import { clamp, dot, noise, seededRandom, smooth } from './loader-math';

type Grain = { x: number; y: number; height: number; level: number; slopeX: number; slopeY: number; miss: number; age: number; life: number; pace: number; size: number; colour: string };
type Field = (x: number, y: number) => number;
type Terrain = { columns: number; rows: number; halfWidth: number; halfHeight: number; heights: Float32Array };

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

function survey({ columns, rows, halfWidth, halfHeight, heights }: Terrain, time: number) {
    const land = landAt(time);
    for (let row = 0; row <= rows; row++) for (let column = 0; column <= columns; column++) heights[row * (columns + 1) + column] = land(column * cell - halfWidth, row * cell - halfHeight);
}

function drawLines(g: CanvasRenderingContext2D, { columns, rows, halfWidth, halfHeight, heights }: Terrain, fade: Field, weight: number) {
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
            const pointX = (edge: number) => edge === 0 ? x + along(a, b) : edge === 1 ? x + cell : edge === 2 ? x + along(d, c) : x;
            const pointY = (edge: number) => edge === 0 ? y : edge === 1 ? y + along(b, c) : edge === 2 ? y + cell : y + along(a, d);
            const path = paths[level * 4 + Math.min(3, Math.floor(strength * 4))]!;
            for (const pair of pairs) { path.moveTo(pointX(pair[0]), pointY(pair[0])); path.lineTo(pointX(pair[1]), pointY(pair[1])); }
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

function settle(grain: Grain, { columns, rows, halfWidth, halfHeight, heights }: Terrain, furthest: number) {
    const across = (grain.x + halfWidth) / cell;
    const down = (grain.y + halfHeight) / cell;
    const column = clamp(Math.floor(across), 0, columns - 1);
    const row = clamp(Math.floor(down), 0, rows - 1);
    const u = clamp(across - column, 0, 1);
    const v = clamp(down - row, 0, 1);
    const at = row * (columns + 1) + column;
    const a = heights[at]!, b = heights[at + 1]!, c = heights[at + columns + 2]!, d = heights[at + columns + 1]!;
    const height = (a + (b - a) * u) * (1 - v) + (d + (c - d) * u) * v;
    grain.slopeX = ((b - a) * (1 - v) + (c - d) * v) / cell;
    grain.slopeY = ((d - a) * (1 - u) + (c - b) * u) / cell;
    grain.height = height;
    const gap = (lowest + grain.level * spacing - height) / (grain.slopeX ** 2 + grain.slopeY ** 2 + 2e-6);
    grain.miss = Math.hypot(grain.slopeX * gap, grain.slopeY * gap);
    const pull = gap * Math.min(1, furthest / (grain.miss || 1));
    grain.x += grain.slopeX * pull;
    grain.y += grain.slopeY * pull;
}

const contourScene: LoaderScene = (width, height, seed) => {
    const random = seededRandom(seed);
    const start = random() * 400000;
    const scale = clamp(Math.sqrt(width * height) / 380, 1, 1.8);
    const weight = 1 / Math.sqrt(scale);
    const halfWidth = width / scale / 2;
    const halfHeight = height * 0.88 / scale / 2;
    const fade: Field = (x, y) => smooth(1.12 - Math.hypot(x / halfWidth, y / halfHeight));
    const columns = Math.ceil(2 * halfWidth / cell);
    const rows = Math.ceil(2 * halfHeight / cell);
    const terrain: Terrain = { columns, rows, halfWidth, halfHeight, heights: new Float32Array((columns + 1) * (rows + 1)) };
    const place = (): Grain => {
        const x = (random() - 0.5) * 2 * halfWidth;
        const y = (random() - 0.5) * 2 * halfHeight;
        const grain: Grain = {
            x, y, height: 0, level: 0, slopeX: 0, slopeY: 0, miss: 0, age: 0, life: 5000 + random() * 5000,
            pace: 0.6 + random() * 0.8, size: 0.9 + random() * 0.8, colour: sand[Math.floor(random() * sand.length)]!
        };
        settle(grain, terrain, 0);
        grain.level = clamp(Math.round((grain.height - lowest) / spacing), 0, levels - 1);
        for (let i = 0; i < 5; i++) settle(grain, terrain, 9);
        return grain;
    };
    survey(terrain, start);
    const grains = Array.from({ length: Math.min(6500, Math.round(halfWidth * halfHeight * 0.18)) }, () => {
        const grain = place();
        grain.age = random() * grain.life;
        return grain;
    });
    return (g, time, step) => {
        survey(terrain, start + time * mapPace);
        g.translate(width / 2, height * 0.45);
        g.scale(scale, scale);
        drawLines(g, terrain, fade, weight);
        for (let i = 0; i < grains.length; i++) {
            let grain = grains[i]!;
            grain.age += step;
            if (grain.age > grain.life || grain.miss > 14 && grain.age > 300) grain = grains[i] = place();
            const steep = Math.hypot(grain.slopeX, grain.slopeY) + 1e-5;
            const walk = grainPace * grain.pace * step / 1000 / steep;
            grain.x -= grain.slopeY * walk;
            grain.y += grain.slopeX * walk;
            settle(grain, terrain, 3);
            const bold = major(grain.level);
            const alpha = fade(grain.x, grain.y) * smooth(grain.age / 700) * smooth((grain.life - grain.age) / 900) * smooth(1 - (grain.miss - 3) / 8);
            dot(g, grain.x, grain.y, grain.size * (bold ? 1.15 : 0.9) * weight, bold ? '#f0cc80' : grain.colour, alpha * (bold ? 1 : 0.78));
        }
    };
};

export const ContourLoader = ({ className }: { className?: string }) => <LoaderCanvas scene={contourScene} name="contours" className={className} />;
