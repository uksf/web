import type { Cloud } from './site-sand-math';
import type { SiteSpec } from './site-sand-spec';

export type MappedGrains = Cloud & { n: number; d: number[]; colours: string[] };

export function drawField(g: CanvasRenderingContext2D, grains: Cloud, n: number, palette: string[], spec: SiteSpec, ox: number, oy: number, cw: number, ch: number) {
    g.lineCap = 'round';
    for (let c = 0; c < palette.length; c++) for (let band = 0; band < 3; band++) {
        let alpha = 0;
        let count = 0;
        g.strokeStyle = palette[c % palette.length]!;
        g.beginPath();
        for (let i = 0; i < n; i++) {
            if (grains.col[i] !== c) continue;
            const a = grains.a[i]!;
            if ((a < 0.1 ? 0 : a < 0.27 ? 1 : 2) !== band) continue;
            const x = grains.x[i]! - ox;
            const y = grains.y[i]! - oy;
            if (x < -8 || y < -8 || x > cw + 8 || y > ch + 8) continue;
            const sx = grains.x[i]! - grains.px[i]!;
            const sy = grains.y[i]! - grains.py[i]!;
            const len = Math.hypot(sx, sy);
            const k = len > spec.grain / 2.2 ? spec.grain / len : 2.2;
            g.moveTo(x - sx * k, y - sy * k);
            g.lineTo(x + 0.01, y);
            alpha += a;
            count++;
        }
        if (!count) continue;
        g.globalAlpha = alpha / count;
        g.lineWidth = band === 0 ? 1.4 : band === 1 ? 1.2 : 1;
        g.stroke();
    }
    g.globalAlpha = 1;
}

export function drawMap(g: CanvasRenderingContext2D, mapped: MappedGrains, ox: number, oy: number) {
    for (let i = 0; i < mapped.n; i++) {
        const z = mapped.d[i * 5 + 2]! / 10;
        const off = Math.hypot(mapped.ox[i]!, mapped.oy[i]!);
        g.fillStyle = mapped.colours[mapped.d[i * 5 + 4]! % mapped.colours.length]!;
        g.globalAlpha = Math.min(1, mapped.d[i * 5 + 3]! / 100 * (1 + Math.min(0.8, off / 14)));
        g.fillRect(mapped.x[i]! - ox - z / 2, mapped.y[i]! - oy - z / 2, z, z);
    }
    g.globalAlpha = 1;
}
