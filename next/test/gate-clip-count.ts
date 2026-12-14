import type { Page } from '@playwright/test';
import { PNG } from 'pngjs';

export type FormControlClipBox = { left: number; right: number; top: number; bottom: number; lineTop: number; lineBottom: number };
export type GlyphClipBounds = { pixels: [number, number][]; left: number; right: number; top: number; bottom: number; lineTop: number; lineBottom: number };
export type ListedGlyphClip = { selector: string; pixels: [number, number][] };

export function glyphBoundsAllow(x: number, y: number, clips: GlyphClipBounds[]) {
    const px = x + 0.5, py = y + 0.5;
    return clips.some(clip => clip.pixels.some(pixel => pixel[0] === x && pixel[1] === y)
        && px >= clip.left - 4 && px <= clip.right + 4 && py >= clip.top - 4 && py <= clip.bottom + 4
        && (px < clip.left || px >= clip.right || py < clip.top || py >= clip.bottom)
        && py >= clip.lineTop && py < clip.lineBottom);
}
type ListedClip = { x: number; y: number; selector: string };

function listedGlyphClip(x: number, y: number, allowed: ListedClip[], boxes: Record<string, FormControlClipBox>) {
    return allowed.some(pixel => {
        const box = boxes[pixel.selector];
        if (pixel.x !== x || pixel.y !== y || !box) return false;
        const horizontalDistance = Math.max(box.left - (x + 1), x - box.right, 0);
        return horizontalDistance <= 4 && (x < box.left || x + 1 > box.right) && y + 1 > box.lineTop && y < box.lineBottom && y + 1 > box.top && y < box.bottom;
    });
}

export function glyphClipPixelCount(a: PNG, b: PNG, allowed: ListedClip[], boxes: Record<string, FormControlClipBox>) {
    if (a.width !== b.width || a.height !== b.height) throw new Error('Screenshot dimensions differ');
    let count = 0;
    for (let i = 0; i < a.data.length; i += 4) {
        if (a.data.readUInt32LE(i) === b.data.readUInt32LE(i)) continue;
        const pixel = i / 4;
        if (!listedGlyphClip(pixel % a.width, Math.floor(pixel / a.width), allowed, boxes)) count++;
    }
    return count;
}

export async function formControlClipBoxes(page: Page, allowed: ListedClip[]) {
    const boxes: Record<string, FormControlClipBox> = {};
    for (const selector of new Set(allowed.map(pixel => pixel.selector))) {
        const input = page.locator(selector);
        if (await input.count() !== 1) continue;
        const box = await input.evaluate(element => {
            if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)) return null;
            const rect = element.getBoundingClientRect(), style = getComputedStyle(element);
            const number = (value: string) => Number.parseFloat(value) || 0;
            const left = rect.left + number(style.borderLeftWidth) + number(style.paddingLeft);
            const right = rect.right - number(style.borderRightWidth) - number(style.paddingRight);
            const top = rect.top + number(style.borderTopWidth) + number(style.paddingTop);
            const bottom = rect.bottom - number(style.borderBottomWidth) - number(style.paddingBottom);
            const lineHeight = number(style.lineHeight) || number(style.fontSize) * 1.2;
            const lineTop = element instanceof HTMLInputElement ? top + (bottom - top - lineHeight) / 2 : top;
            return { left, right, top, bottom, lineTop, lineBottom: lineTop + lineHeight };
        });
        if (box) boxes[selector] = box;
    }
    return boxes;
}
