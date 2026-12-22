export function crestHash(i: number, seed: number) {
    let a = Math.imul(((Math.imul(i + 1, 0x9E3779B1) ^ (seed >>> 0)) >>> 0) ^ ((Math.imul(i + 1, 0x9E3779B1) ^ (seed >>> 0)) >>> 16), 0x7FEB352D);
    return ((Math.imul(a ^ (a >>> 15), 0x846CA68B) ^ (a >>> 16)) >>> 0) / 4294967296;
}

export function crestSmooth(v: number) {
    return v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v);
}

export function crestNoise(u: number, seed: number) {
    let sum = 0;
    let amp = 1;
    let norm = 0;
    for (let k = 0; k < 3; k++) {
        const f = u * 2.2 * Math.pow(2.1, k) + crestHash(k, seed) * 40;
        const c = Math.floor(f);
        const s = crestSmooth(f - c);
        const a = crestHash(c + 997 * k, seed ^ 0x2c1b);
        const b = crestHash(c + 1 + 997 * k, seed ^ 0x2c1b);
        sum += amp * (a + (b - a) * s);
        norm += amp;
        amp *= 0.55;
    }
    return sum / norm;
}

export function crestRim(ang: number, seed: number) {
    return 1 + (crestNoise(Math.cos(ang) * 0.9 + 3.3, seed ^ 0x5a) + crestNoise(Math.sin(ang) * 0.9 + 7.1, seed ^ 0x6b) - 1) * 0.3;
}

export function crestSlot(i: number, seed: number, rx: number, ry: number, fuzz: number) {
    const u = crestHash(i, seed);
    const v = crestHash(i, seed ^ 0x51ed);
    const keep = crestHash(i, seed ^ 0x9e1);
    const ang = u * 6.283185;
    const rim = crestRim(ang, seed);
    let rad = Math.sqrt(v) * rim;
    if (keep > 1 - crestSmooth((rad / rim - (1 - fuzz)) / fuzz)) rad = Math.sqrt(crestHash(i, seed ^ 0x3c7)) * (1 - fuzz * 0.7) * rim;
    let x = Math.cos(ang) * rad * rx;
    let y = Math.sin(ang) * rad * ry;
    x += (crestNoise(y / Math.max(6, ry) * 2.4, seed + (i % 80)) - 0.5) * rx * 0.05;
    y += (crestNoise(x / Math.max(6, rx) * 2.4, seed ^ 0x77) - 0.5) * ry * 0.08;
    return [x, y];
}
