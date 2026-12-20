
const CHAR_WIDTH = 1;
const CHAR_HEIGHT = 2;
const SAMPLE_FONT_SIZE = 16;
const PRINTABLE_START = 32;
const PRINTABLE_END = 126;

export interface CharBitmap {
    alphas: number[];
}

export type CharAtlas = Map<number, CharBitmap>;

export function generateCharBitmaps(canvas: HTMLCanvasElement, scale: number = 1): CharAtlas {
    const atlas: CharAtlas = new Map();
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return atlas;

    const charW = CHAR_WIDTH * scale;
    const charH = CHAR_HEIGHT * scale;

    const cellW = SAMPLE_FONT_SIZE;
    const cellH = SAMPLE_FONT_SIZE;
    canvas.width = cellW;
    canvas.height = cellH;

    ctx.font = `bold ${SAMPLE_FONT_SIZE}px monospace`;
    ctx.textBaseline = 'top';

    let globalMax = 0;
    const rawValues: { code: number; alphas: number[] }[] = [];

    for (let code = PRINTABLE_START; code <= PRINTABLE_END; code++) {
        ctx.clearRect(0, 0, cellW, cellH);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(String.fromCharCode(code), 0, 0);

        const imageData = ctx.getImageData(0, 0, cellW, cellH);
        const pixels = imageData.data;

        const alphas: number[] = [];
        for (let dy = 0; dy < charH; dy++) {
            const srcYStart = Math.floor((dy * cellH) / charH);
            const srcYEnd = Math.floor(((dy + 1) * cellH) / charH);
            for (let dx = 0; dx < charW; dx++) {
                const srcXStart = Math.floor((dx * cellW) / charW);
                const srcXEnd = Math.floor(((dx + 1) * cellW) / charW);

                let sum = 0;
                let count = 0;
                for (let y = srcYStart; y < srcYEnd; y++) {
                    for (let x = srcXStart; x < srcXEnd; x++) {
                        sum += pixels[(y * cellW + x) * 4 + 3];
                        count++;
                    }
                }
                const avg = count > 0 ? sum / count : 0;
                alphas.push(avg);
                globalMax = Math.max(globalMax, avg);
            }
        }

        rawValues.push({ code, alphas });
    }

    const normScale = globalMax > 0 ? 255 / globalMax : 0;
    for (const { code, alphas } of rawValues) {
        atlas.set(code, {
            alphas: alphas.map(a => Math.round(a * normScale))
        });
    }

    atlas.set(32, { alphas: new Array(charW * charH).fill(0) });

    return atlas;
}

export function parseHexColor(hex: string): [number, number, number] {
    if (hex.startsWith('rgba')) {
        const match = hex.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        if (match) {
            return [parseInt(match[1]), parseInt(match[2]), parseInt(match[3])];
        }
    }
    const h = hex.replace('#', '');
    if (h.length === 3) {
        return [
            parseInt(h[0] + h[0], 16),
            parseInt(h[1] + h[1], 16),
            parseInt(h[2] + h[2], 16)
        ];
    }
    return [
        parseInt(h.substring(0, 2), 16),
        parseInt(h.substring(2, 4), 16),
        parseInt(h.substring(4, 6), 16)
    ];
}

const colorCache = new Map<string, [number, number, number]>();

function getCachedColor(color: string): [number, number, number] {
    let rgb = colorCache.get(color);
    if (!rgb) {
        rgb = parseHexColor(color);
        colorCache.set(color, rgb);
    }
    return rgb;
}

export function renderLineToImageData(
    line: string,
    segments: { color: string; start: number; end: number }[],
    atlas: CharAtlas,
    data: Uint8ClampedArray,
    canvasWidth: number,
    yOffset: number,
    bgR: number,
    bgG: number,
    bgB: number,
    maxChars: number,
    scale: number = 1
): void {
    const len = line.length;
    if (len === 0 || segments.length === 0) return;

    const charW = CHAR_WIDTH * scale;
    const charH = CHAR_HEIGHT * scale;
    const charsToRender = Math.min(len, maxChars, Math.floor(canvasWidth / charW));

    for (const seg of segments) {
        const startChar = Math.round(seg.start * len);
        const endChar = Math.min(Math.round(seg.end * len), charsToRender);
        const [fgR, fgG, fgB] = getCachedColor(seg.color);

        for (let col = startChar; col < endChar; col++) {
            if (col >= charsToRender) break;

            const code = line.charCodeAt(col);
            if (code < PRINTABLE_START || code > PRINTABLE_END) continue;

            const bitmap = atlas.get(code);
            if (!bitmap || bitmap.alphas.every(a => a === 0)) continue;

            const x = col * charW;
            if (x >= canvasWidth) break;

            for (let dy = 0; dy < charH; dy++) {
                for (let dx = 0; dx < charW; dx++) {
                    const alphaVal = bitmap.alphas[dy * charW + dx];
                    if (alphaVal > 0) {
                        const alpha = alphaVal / 255;
                        const idx = ((yOffset + dy) * canvasWidth + x + dx) * 4;
                        data[idx] = bgR + (fgR - bgR) * alpha;
                        data[idx + 1] = bgG + (fgG - bgG) * alpha;
                        data[idx + 2] = bgB + (fgB - bgB) * alpha;
                        data[idx + 3] = 255;
                    }
                }
            }
        }
    }
}

export function fillBackground(
    data: Uint8ClampedArray,
    width: number,
    startY: number,
    endY: number,
    r: number,
    g: number,
    b: number
): void {
    const rowBytes = width * 4;
    const row = new Uint8Array(rowBytes);
    for (let x = 0; x < width; x++) {
        const idx = x * 4;
        row[idx] = r;
        row[idx + 1] = g;
        row[idx + 2] = b;
        row[idx + 3] = 255;
    }

    const u8 = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    for (let y = startY; y < endY; y++) {
        u8.set(row, y * rowBytes);
    }
}
