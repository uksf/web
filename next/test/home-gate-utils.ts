import type { Page } from '@playwright/test';
import { PNG } from 'pngjs';

const visual = /^(align|appearance|backface-visibility|background|border|bottom|box|clip|color|column-gap|display|filter|flex|float|font|gap|grid|height|inset|isolation|justify|left|letter-spacing|line-height|margin|max-|min-|mix-blend-mode|object|opacity|order|outline|overflow|padding|perspective|place|position|right|rotate|row-gap|scale|text|top|transform|translate|vertical-align|visibility|white-space|width|word|z-index)/;

export type ElementSnapshot = { path: string; tag: string; classes: string[]; properties: Record<string, string>; rect: number[]; selectors: string[] };
export type Correspondence = { original: string; live: string };

export const correspondences: Record<string, Correspondence[]> = {
    'Home-2-Notifications': [
        { original: '.nls > div.nr:nth-child(4)', live: '.nls > a.nr:nth-child(4)' },
        { original: '.nls > div.nr:nth-child(5)', live: '.nls > a.nr:nth-child(5)' },
    ],
    'Home-8-Applicant': [{ original: '.vh-h > span.av', live: '.vh-h > a.av' }],
};

export async function elements(page: Page, all: boolean, selectors: string[] = []): Promise<ElementSnapshot[]> {
    const snapshots = await page.locator('.vh, .vp').first().evaluate((root, selectors) => [root, ...root.querySelectorAll('*')].map(element => {
        const path: number[] = [];
        for (let node: Element | null = element; node && node !== root; node = node.parentElement) path.unshift([...node.parentElement!.children].indexOf(node));
        const computed = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return {
            path: path.join('/'), tag: element.tagName, classes: [...element.classList].sort(),
            properties: Object.fromEntries([...computed].filter(key => !key.startsWith('--')).map(key => [key, computed.getPropertyValue(key)])),
            rect: [rect.x, rect.y, rect.width, rect.height],
            selectors: selectors.filter(selector => element.matches(selector)),
        };
    }), selectors);
    if (!all) for (const item of snapshots) item.properties = Object.fromEntries(Object.entries(item.properties).filter(([key]) => visual.test(key)));
    return snapshots;
}

export function compareElements(expected: ElementSnapshot[], actual: ElementSnapshot[], design: boolean, correspondence: Correspondence[] = []) {
    const differences: string[] = [];
    const left = new Map(expected.map(item => [item.path, item]));
    const right = new Map(actual.map(item => [item.path, item]));
    for (const path of new Set([...left.keys(), ...right.keys()])) {
        const a = left.get(path), b = right.get(path);
        if (!a || !b) { differences.push(`${path}: unmatched element`); continue; }
        const allowed = design && path === '' ? ['frame', 'loa', 'guest'] : [];
        const classes = (list: string[]) => list.filter(name => !allowed.includes(name)).join(' ');
        const allowedIdentity = correspondence.some(pair => a.selectors.includes(pair.original) && b.selectors.includes(pair.live));
        if ((a.tag !== b.tag && !allowedIdentity) || classes(a.classes) !== classes(b.classes)) differences.push(`${path}: unmatched element identity ${a.tag}.${classes(a.classes)} != ${b.tag}.${classes(b.classes)}`);
        for (const key of new Set([...Object.keys(a.properties), ...Object.keys(b.properties)])) {
            const normalize = (value: string | undefined) => key === 'font-family' ? value?.replaceAll('"', '') : value;
            if (normalize(a.properties[key]) !== normalize(b.properties[key])) differences.push(`${path} ${key}: ${a.properties[key]} != ${b.properties[key]}`);
        }
        if (design && a.rect.some((value, i) => value !== b.rect[i])) differences.push(`${path} geometry: ${a.rect} != ${b.rect}`);
    }
    return differences;
}

export function pixelCount(a: PNG, b: PNG) {
    if (a.width !== b.width || a.height !== b.height) throw new Error('Screenshot dimensions differ');
    let count = 0;
    for (let i = 0; i < a.data.length; i += 4) if (a.data.readUInt32LE(i) !== b.data.readUInt32LE(i)) count++;
    return count;
}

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

export async function applyPick8B(page: Page) {
    return page.locator('.btn, .qb.sm').evaluateAll(nodes => {
        let count = 0;
        for (const node of nodes) if (getComputedStyle(node).height === '32px') {
            (node as HTMLElement).style.setProperty('height', '36px', 'important');
            count++;
        }
        return count;
    });
}
