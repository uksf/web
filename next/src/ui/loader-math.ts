export const clamp = (value: number, low: number, high: number) => value < low ? low : value > high ? high : value;
export const smooth = (value: number) => value <= 0 ? 0 : value >= 1 ? 1 : value * value * (3 - 2 * value);

export function seededRandom(start: number) {
    let seed = start;
    return () => {
        seed = (seed + 0x6D2B79F5) >>> 0;
        let mixed = Math.imul(seed ^ seed >>> 15, seed | 1);
        mixed ^= mixed + Math.imul(mixed ^ mixed >>> 7, mixed | 61);
        return ((mixed ^ mixed >>> 14) >>> 0) / 4294967296;
    };
}

const side = 64;
const lattice = Float32Array.from({ length: side * side }, seededRandom(7));
const corner = (x: number, y: number) => lattice[(x & side - 1) + (y & side - 1) * side]!;

export function noise(x: number, y: number) {
    const left = Math.floor(x);
    const top = Math.floor(y);
    const u = smooth(x - left);
    const v = smooth(y - top);
    return (corner(left, top) * (1 - u) + corner(left + 1, top) * u) * (1 - v) + (corner(left, top + 1) * (1 - u) + corner(left + 1, top + 1) * u) * v;
}

export function dot(g: CanvasRenderingContext2D, x: number, y: number, size: number, colour: string, alpha: number) {
    if (alpha < 0.02) return;
    g.globalAlpha = Math.min(1, alpha);
    g.fillStyle = colour;
    g.fillRect(x - size / 2, y - size / 2, size, size);
}
