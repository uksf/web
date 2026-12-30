import { crestCells, crestGrid } from './crest-cells';
import { LoaderCanvas, type LoaderScene } from './loader-canvas';
import { clamp, dot, seededRandom, smooth } from './loader-math';

type OrbPoint = { x: number; y: number; z: number; band: number };
type CrestCell = { x: number; y: number; metal: number; edge: boolean };
type Grain = OrbPoint & { leaves: CrestCell; returns: CrestCell; lagX: number; lagY: number };
type Rgb = [number, number, number];

const crestHeight = crestGrid.rows * crestGrid.step;
const orbRadius = 86;
const leave = 1700;
const stay = 2700;
const rest = 2300;
const first = 1200;
const back = leave + stay;
const cycle = back + leave + rest;
const gather = leave - 420;
const thickness = [-5, -2.5, 0, 2.5];
const face = 5;
const faceTone = 0.74;

const mix = (from: Rgb, to: Rgb, amount: number) => `rgb(${from.map((value, i) => Math.floor(value + (to[i]! - value) * amount)).join()})`;
const ramp = (dark: Rgb, middle: Rgb, light: Rgb) => Array.from({ length: 32 }, (_, i) => i < 19 ? mix(dark, middle, i / 18.6) : mix(middle, light, (i - 18.6) / 12.4));
const gold = ramp([66, 50, 18], [214, 160, 22], [255, 226, 120]);
const silver = ramp([58, 56, 52], [184, 180, 170], [255, 253, 245]);
const tone = (metal: number, light: number) => (metal === 1 ? gold : silver)[clamp(Math.floor(light * 31), 0, 31)]!;

function turner(angle: number, tilt: number) {
    const cosAngle = Math.cos(angle), sinAngle = Math.sin(angle), cosTilt = Math.cos(tilt), sinTilt = Math.sin(tilt);
    return (x: number, y: number, z: number) => {
        const deep = z * cosAngle - x * sinAngle;
        const depth = y * sinTilt + deep * cosTilt;
        const near = 520 / (520 - depth);
        return { x: (x * cosAngle + z * sinAngle) * near, y: (y * cosTilt - deep * sinTilt) * near, depth };
    };
}

const orbTurn = (now: number) => turner(now * 0.00045, 0.35);

function byRow<T>(items: T[], place: (item: T) => { x: number; y: number }) {
    const placed = items.map(item => { const { x, y } = place(item); return { item, x, y }; }).sort((a, b) => a.y - b.y);
    const row = Math.ceil(placed.length / 44);
    return Array.from({ length: Math.ceil(placed.length / row) }, (_, i) => placed.slice(i * row, (i + 1) * row).sort((a, b) => a.x - b.x)).flat().map(entry => entry.item);
}

function crestCellsDrawn(): CrestCell[] {
    const bytes = Uint8Array.from(atob(crestCells), char => char.charCodeAt(0));
    const { columns, rows, step } = crestGrid;
    const metalAt = (column: number, row: number) => {
        if (column < 0 || row < 0 || column >= columns || row >= rows) return 0;
        const cell = row * columns + column;
        return bytes[cell >> 2]! >> (cell & 3) * 2 & 3;
    };
    const cells = Array.from({ length: columns * rows }, (_, i) => ({ column: i % columns, row: Math.floor(i / columns) })).filter(cell => metalAt(cell.column, cell.row));
    return cells.map(({ column, row }) => ({
        x: (column - (columns - 1) / 2) * step, y: row * step - crestHeight / 2, metal: metalAt(column, row),
        edge: !metalAt(column - 1, row) || !metalAt(column + 1, row) || !metalAt(column, row - 1) || !metalAt(column, row + 1)
    }));
}

function crestGrains(): Grain[] {
    const crest = byRow(crestCellsDrawn(), place => place);
    const golden = Math.PI * (3 - Math.sqrt(5));
    const orb = crest.map((_, i): OrbPoint => {
        const band = 1 - 2 * (i + 0.5) / crest.length;
        const radius = Math.sqrt(1 - band * band) * orbRadius;
        return { x: Math.cos(i * golden) * radius, y: band * orbRadius, z: Math.sin(i * golden) * radius, band };
    });
    const partners = (now: number) => {
        const spun = orbTurn(now);
        return new Map(byRow(orb, point => spun(point.x, point.y, point.z)).map((point, i) => [point, crest[i]!]));
    };
    const leaves = partners(leave / 2);
    const returns = partners(back + leave / 2);
    const random = seededRandom(1);
    return orb.map(point => ({ ...point, leaves: leaves.get(point)!, returns: returns.get(point)!, lagX: random(), lagY: random() }));
}

let cached: Grain[] | null = null;

const crestScene: LoaderScene = (width, height) => {
    const grains = cached ??= crestGrains();
    const edges = grains.map(grain => grain.leaves).filter(place => place.edge);
    const scale = Math.min(1.4, height / 300, width / 260);
    return (g, time) => {
        const now = (time - first + cycle) % cycle;
        const away = now < back + leave;
        const swung = turner(0.42 * Math.sin(time * 0.0007), 0);
        const spun = orbTurn(now);
        g.translate(width / 2, height * 0.45);
        g.scale(scale, scale);
        const side = away ? smooth(1 - now / 400) + smooth((now - back - leave + 250) / 250) : 1;
        if (side) for (const z of thickness) for (const grain of edges) {
            const at = swung(grain.x, grain.y, z);
            dot(g, at.x, at.y, 1.5, tone(grain.metal, 0.2 + z * 0.02), side);
        }
        for (const grain of grains) {
            const crest = now < leave + stay / 2 ? grain.leaves : grain.returns;
            const metal = now < leave + stay * (0.2 + 0.6 * grain.lagX) ? grain.leaves.metal : grain.returns.metal;
            const from = swung(crest.x, crest.y, face);
            const lag = (crest.y / crestHeight + 0.5) * 260 + grain.lagX * 160;
            const moved = away ? smooth((now - lag) / gather) * (1 - smooth((now - back - lag) / gather)) : 0;
            if (!moved) { dot(g, from.x, from.y, 1.3, tone(metal, faceTone), 1); continue; }
            const to = spun(grain.x, grain.y, grain.z);
            const near = clamp((to.depth / orbRadius + 1) / 2, 0, 1);
            const glow = Math.pow(0.5 + 0.5 * Math.sin(grain.band * 9 - time * 0.0016), 3) * near;
            const drift = Math.sin(moved * Math.PI) * 9;
            const size = 1.3 + (near * 0.5 + glow * 0.5 - 0.2) * moved;
            const light = faceTone + (0.35 + 0.35 * near + 0.3 * glow - faceTone) * moved;
            const x = from.x + (to.x - from.x) * moved + drift * (grain.lagY - 0.5);
            const y = from.y + (to.y - from.y) * moved + drift * (grain.lagX - 0.5);
            dot(g, x, y, size, tone(metal, light), 1 + (near * 0.7 - 0.9) * moved);
        }
    };
};

export const CrestLoader = ({ className }: { className?: string }) => <LoaderCanvas scene={crestScene} name="crest" className={className} />;
