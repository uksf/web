import type { Page } from '@playwright/test';
import { PNG } from 'pngjs';
import { glyphBoundsAllow, type GlyphClipBounds } from './gate-clip-count';

const visual = /^(-webkit-text-security|align|appearance|backface-visibility|background|border|bottom|box|clip|color|column-gap|display|filter|flex|float|font|gap|grid|height|inset|isolation|justify|left|letter-spacing|line-height|margin|max-|min-|mix-blend-mode|object|opacity|order|outline|overflow|padding|perspective|place|position|right|rotate|row-gap|scale|text|top|transform|translate|vertical-align|visibility|white-space|width|word|z-index)/;

export type ElementSnapshot = { path: string; tag: string; classes: string[]; properties: Record<string, string>; rect: number[]; selectors: string[]; textRect?: number[]; textIndex?: number; contentRect?: number[]; value?: string; placeholder?: { shown: boolean; color: string } };
export type Correspondence = { original: string; live: string; kind?: 'form-control' | 'formControlTextHost' | 'form control correspondence'; formControl?: boolean; formControlTextHost?: boolean };
export type GlyphClip = { x: number; y: number; input: string };
export type InputBox = { left: number; top: number; right: number; bottom: number; textTop: number; textBottom: number };

const formControlCorrespondenceProperties = new Set(['overflow-x', 'overflow-y', 'overflow-block', 'overflow-inline', '-webkit-text-security']);

export async function elements(page: Page, all: boolean, selectors: string[] = [], root = '.vh, .vp'): Promise<ElementSnapshot[]> {
    const snapshots = await page.locator(root).first().evaluate((root, selectors) => {
        const shapes = (target: Element) => [...target.querySelectorAll('*')].map(node => [node.tagName, ...[...node.attributes].filter(item => !item.name.startsWith('data-')).map(item => `${item.name}=${item.value}`)].join(' ')).join(', ');
        const clipShape = (value: string) => value.replace(/^url\("#(.+)"\)$/, (_, id: string) => {
            const target = document.getElementById(id);
            return `url(${target ? shapes(target) : 'missing'})`;
        });
        return [root, ...root.querySelectorAll('*')].map(element => {
        const path: number[] = [];
        for (let node: Element | null = element; node && node !== root; node = node.parentElement) path.unshift([...node.parentElement!.children].indexOf(node));
        const computed = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        const text = [...element.childNodes].find(node => node.nodeType === Node.TEXT_NODE && node.textContent?.trim());
        const range = document.createRange();
        if (text) range.selectNodeContents(text);
        const textBox = text ? range.getBoundingClientRect() : undefined;
        const textIndex = text ? [...element.childNodes].slice(0, [...element.childNodes].indexOf(text as ChildNode)).filter(node => node.nodeType === Node.ELEMENT_NODE).length : undefined;
        const field = element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement ? element : null;
        const left = parseFloat(computed.borderLeftWidth) + parseFloat(computed.paddingLeft);
        const top = parseFloat(computed.borderTopWidth) + parseFloat(computed.paddingTop);
        const right = parseFloat(computed.borderRightWidth) + parseFloat(computed.paddingRight);
        const bottom = parseFloat(computed.borderBottomWidth) + parseFloat(computed.paddingBottom);
        return {
            path: path.join('/'), tag: element.tagName, classes: [...element.classList].sort(),
            properties: Object.fromEntries([...computed].filter(key => !key.startsWith('--')).map(key => [key, key === 'clip-path' ? clipShape(computed.getPropertyValue(key)) : computed.getPropertyValue(key)])),
            rect: [rect.x, rect.y, rect.width, rect.height],
            textRect: textBox ? [textBox.x, textBox.y, textBox.width, textBox.height] : undefined,
            contentRect: [rect.x + left, rect.y + top, rect.width - left - right, rect.height - top - bottom],
            textIndex,
            value: field?.value,
            placeholder: field ? { shown: !field.value && !!field.placeholder, color: getComputedStyle(field, '::placeholder').color } : undefined,
            selectors: selectors.filter(selector => element.matches(selector)),
        };
    }); }, selectors);
    if (!all) for (const item of snapshots) item.properties = Object.fromEntries(Object.entries(item.properties).filter(([key]) => visual.test(key)));
    return snapshots;
}

export function compareElements(expected: ElementSnapshot[], actual: ElementSnapshot[], design: boolean, correspondence: Correspondence[] = [], ignoredRootClasses: string[] = []) {
    const differences: string[] = [];
    const left = new Map(expected.map(item => [item.path, item]));
    const right = new Map(actual.map(item => [item.path, item]));
    if (design) for (const pair of correspondence.filter(item => item.formControlTextHost || item.kind === 'formControlTextHost')) {
        const original = expected.find(item => item.selectors.includes(pair.original));
        const host = actual.find(item => item.selectors.includes(pair.live));
        if (!original || !host) continue;
        const prefix = `${host.path}/`;
        const slot = original.textIndex ?? 0;
        const child = actual.find(item => item.path === `${prefix}${slot}`);
        const nested = actual.filter(item => item.path.startsWith(`${prefix}${slot}/`));
        const input = child?.tag === 'INPUT' || child?.tag === 'TEXTAREA' ? child : child?.tag === 'SPAN' && nested.length === 1 && nested[0].tag === 'INPUT' ? nested[0] : undefined;
        if (!input || !input.contentRect) { differences.push(`${host.path}: unmatched element formControl text host input`); continue; }
        if (!original.textRect) {
            if (input.value || input.placeholder?.shown) differences.push(`${host.path}: formControl text host expected empty input`);
            const next = actual.find(item => item.path === `${prefix}1`);
            const box = input.contentRect;
            const bounds = host.contentRect;
            if (!bounds || box[0] < bounds[0] || box[0] + box[2] > bounds[0] + bounds[2] || box[1] < bounds[1] || box[1] + box[3] > bounds[1] + bounds[3] || (next && box[0] + box[2] > next.rect[0])) differences.push(`${host.path}: formControl text host empty slot geometry`);
        }
        const inputColour = input.placeholder?.shown ? input.placeholder.color : input.properties.color;
        if (original.textRect) {
            const [textLeft, textTop, textWidth, textHeight] = original.textRect;
            const [inputLeft, inputTop, inputWidth, inputHeight] = input.contentRect;
            const centred = pair.formControlTextHost && pair.kind !== 'formControlTextHost';
            const geometry = centred ? textLeft !== inputLeft || textWidth !== inputWidth || textTop + textHeight / 2 !== inputTop + inputHeight / 2 : original.textRect.some((value, index) => value !== input.contentRect![index]);
            if (geometry) differences.push(`${host.path}: formControl text host geometry ${original.textRect} != ${input.contentRect}`);
        }
        for (const key of ['font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing']) {
            if (original.properties[key] !== input.properties[key]) differences.push(`${host.path}: formControl text host ${key}: ${original.properties[key]} != ${input.properties[key]}`);
        }
        if (original.properties.color !== inputColour) differences.push(`${host.path}: formControl text host color: ${original.properties.color} != ${inputColour}`);
        for (const [path, item] of [...right]) {
            if (!path.startsWith(prefix)) continue;
            right.delete(path);
            const parts = path.slice(prefix.length).split('/');
            const index = Number(parts[0]);
            if (index === slot || path.startsWith(`${prefix}${slot}/`)) continue;
            if (index > slot) parts[0] = String(index - 1);
            right.set(prefix + parts.join('/'), item);
        }
    }
    for (const path of new Set([...left.keys(), ...right.keys()])) {
        const a = left.get(path), b = right.get(path);
        if (!a || !b) { differences.push(`${path}: unmatched element`); continue; }
        const allowed = design && path === '' ? ignoredRootClasses : [];
        const classes = (list: string[]) => list.filter(name => !allowed.includes(name)).join(' ');
        const matchingCorrespondence = correspondence.find(pair => a.selectors.includes(pair.original) && b.selectors.includes(pair.live));
        const allowedIdentity = Boolean(matchingCorrespondence);
        if ((a.tag !== b.tag && !allowedIdentity) || classes(a.classes) !== classes(b.classes)) differences.push(`${path}: unmatched element identity ${a.tag}.${classes(a.classes)} != ${b.tag}.${classes(b.classes)}`);
        for (const key of new Set([...Object.keys(a.properties), ...Object.keys(b.properties)])) {
            const formControlPair = matchingCorrespondence?.formControl || matchingCorrespondence?.kind === 'form-control' || matchingCorrespondence?.kind === 'form control correspondence';
            if (design && formControlPair && ['INPUT', 'TEXTAREA'].includes(b.tag) && formControlCorrespondenceProperties.has(key)) continue;
            const normalize = (value: string | undefined) => key === 'font-family' ? value?.replaceAll('"', '') : value;
            if (normalize(a.properties[key]) !== normalize(b.properties[key])) differences.push(`${path} ${key}: ${a.properties[key]} != ${b.properties[key]}`);
        }
        if (design && a.rect.some((value, i) => value !== b.rect[i])) differences.push(`${path} geometry: ${a.rect} != ${b.rect}`);
    }
    return differences;
}

export type FormControlGlyphClip = { selector: string; x: number; y: number };
type GlyphClipRegion = { x: number; y: number; left: number; right: number; lineTop: number; lineBottom: number };

export async function formControlGlyphClips(page: Page, clips: FormControlGlyphClip[]): Promise<GlyphClipRegion[]> {
    return Promise.all(clips.map(async clip => {
        const locator = page.locator(clip.selector);
        if (await locator.count() !== 1) throw new Error(`formControl glyph clip: selector must match one control: ${clip.selector}`);
        return locator.evaluate((node, point) => {
            if (!(node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement)) throw new Error('formControl glyph clip: expected input or textarea');
            const r = node.getBoundingClientRect(), s = getComputedStyle(node);
            const px = (value: string) => Number.parseFloat(value) || 0;
            const left = r.left + px(s.borderLeftWidth) + px(s.paddingLeft);
            const right = r.right - px(s.borderRightWidth) - px(s.paddingRight);
            const top = r.top + px(s.borderTopWidth) + px(s.paddingTop);
            const bottom = r.bottom - px(s.borderBottomWidth) - px(s.paddingBottom);
            const lineHeight = px(s.lineHeight) || px(s.fontSize) * 1.2;
            const lineTop = node instanceof HTMLInputElement ? (top + bottom - lineHeight) / 2 : top;
            return { ...point, left, right, lineTop, lineBottom: lineTop + lineHeight };
        }, { x: clip.x, y: clip.y });
    }));
}

export function formControlGlyphClipPixel(x: number, y: number, clips: GlyphClipRegion[]) {
    return clips.some(clip => clip.x === x && clip.y === y && y >= clip.lineTop && y < clip.lineBottom && ((x < clip.left && x >= clip.left - 4) || (x >= clip.right && x < clip.right + 4)));
}

export function pixelCount(a: PNG, b: PNG, clips: GlyphClipRegion[] | GlyphClipBounds[] = []) {
    if (a.width !== b.width || a.height !== b.height) throw new Error('Screenshot dimensions differ');
    const bounds = clips.length > 0 && 'pixels' in clips[0];
    let count = 0;
    for (let i = 0; i < a.data.length; i += 4) {
        if (a.data.readUInt32LE(i) === b.data.readUInt32LE(i)) continue;
        const x = (i / 4) % a.width, y = Math.floor(i / 4 / a.width);
        const allowed = bounds ? glyphBoundsAllow(x, y, clips as GlyphClipBounds[]) : formControlGlyphClipPixel(x, y, clips as GlyphClipRegion[]);
        if (!allowed) count++;
    }
    return count;
}

export function differingPixels(a: PNG, b: PNG) {
    if (a.width !== b.width || a.height !== b.height) throw new Error('Screenshot dimensions differ');
    const pixels: { x: number; y: number }[] = [];
    for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) {
        const index = (y * a.width + x) * 4;
        if (a.data.readUInt32LE(index) !== b.data.readUInt32LE(index)) pixels.push({ x, y });
    }
    return pixels;
}

function outsideContentBox(pixel: { x: number; y: number }, box: InputBox) {
    const x = pixel.x + 0.5;
    const y = pixel.y + 0.5;
    const straddlesColumnEdge = pixel.x < box.left || pixel.x + 1 > box.right;
    if (x >= box.left && x < box.right && y >= box.top && y < box.bottom) return straddlesColumnEdge ? 0 : null;
    const dx = x < box.left ? box.left - x : x >= box.right ? x - box.right : 0;
    const dy = y < box.top ? box.top - y : y >= box.bottom ? y - box.bottom : 0;
    return Math.hypot(dx, dy);
}

export function formControlGlyphClip(pixels: { x: number; y: number }[], allowed: GlyphClip[], boxes: Record<string, InputBox>) {
    const rejections: string[] = [];
    for (const pixel of pixels) {
        const listed = allowed.find(item => item.x === pixel.x && item.y === pixel.y);
        if (!listed) {
            rejections.push(`formControl glyph clip: unlisted pixel (${pixel.x}, ${pixel.y})`);
            continue;
        }
        const box = boxes[listed.input];
        const distance = box ? outsideContentBox(pixel, box) : null;
        const onLine = !!box && pixel.y + 0.5 >= box.textTop && pixel.y + 0.5 < box.textBottom;
        if (!box || distance === null || distance > 4 || !onLine) rejections.push(`formControl glyph clip: (${pixel.x}, ${pixel.y}) is not within 4px outside ${listed.input} on the text line`);
    }
    return rejections;
}

export async function glyphClipBoxes(page: Page, clips: GlyphClip[]) {
    const selectors = [...new Set(clips.map(clip => clip.input))];
    return page.evaluate(selectors => {
        const boxes: Record<string, { left: number; top: number; right: number; bottom: number; textTop: number; textBottom: number }> = {};
        for (const selector of selectors) {
            const input = document.querySelector(selector);
            if (!(input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement)) continue;
            const rect = input.getBoundingClientRect();
            const style = getComputedStyle(input);
            const edge = (name: string) => parseFloat(style.getPropertyValue(name)) || 0;
            const left = rect.x + edge('border-left-width') + edge('padding-left');
            const right = rect.x + rect.width - edge('border-right-width') - edge('padding-right');
            const top = rect.y + edge('border-top-width') + edge('padding-top');
            const bottom = rect.y + rect.height - edge('border-bottom-width') - edge('padding-bottom');
            const fontSize = parseFloat(style.fontSize) || 0;
            const lineHeight = style.lineHeight === 'normal' ? fontSize * 1.2 : parseFloat(style.lineHeight);
            const textTop = input instanceof HTMLTextAreaElement ? top : top + (bottom - top - lineHeight) / 2;
            boxes[selector] = { left, top, right, bottom, textTop, textBottom: textTop + lineHeight };
        }
        return boxes;
    }, selectors);
}

export type DesignBoard = { correspondences: Correspondence[]; root: string; ignoredRootClasses: string[]; glyphClips?: GlyphClip[] };

export async function designDifferences(original: Page, regen: Page, board: DesignBoard, residualPixels: { x: number; y: number }[]) {
    const diffs: string[] = [];
    let clipped = false;
    if (residualPixels.length && board.glyphClips?.length) {
        const rejections = formControlGlyphClip(residualPixels, board.glyphClips, await glyphClipBoxes(regen, board.glyphClips));
        if (rejections.length) diffs.push(...rejections);
        else clipped = true;
    }
    const mapping = board.correspondences;
    diffs.push(...compareElements(await elements(original, false, mapping.map(pair => pair.original), board.root), await elements(regen, false, mapping.map(pair => pair.live), board.root), true, mapping, board.ignoredRootClasses));
    return { diffs, clipped };
}

export { formControlClipBoxes, glyphClipPixelCount, type GlyphClipBounds, type ListedGlyphClip } from './gate-clip-count';


export function diffImage(a: PNG, b: PNG) {
    if (a.width !== b.width || a.height !== b.height) throw new Error('Screenshot dimensions differ');
    const diff = new PNG({ width: a.width, height: a.height });
    for (let i = 0; i < a.data.length; i += 4) {
        const changed = a.data.readUInt32LE(i) !== b.data.readUInt32LE(i);
        diff.data[i] = changed ? 255 : a.data[i];
        diff.data[i + 1] = changed ? 0 : a.data[i + 1];
        diff.data[i + 2] = changed ? 0 : a.data[i + 2];
        diff.data[i + 3] = 255;
    }
    return PNG.sync.write(diff);
}

