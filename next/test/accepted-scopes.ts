import type { Page } from '@playwright/test';
import { elements } from './gate-utils';
import type { DifferenceClass, DifferenceScope } from './accepted-differences';

export async function acceptedScopes(original: Page, regen: Page, root: string, classes: DifferenceClass[], boardId: string) {
    const selectors: Partial<Record<DifferenceClass, string>> = {
        'rich-text-editor': '.dx, .rich-text-editor, .rich-text-toolbar',
        'real-input-text': 'input:not([type=hidden]), textarea, span:has(> input:only-child), .ki:has(> span > input)',
        'chart-internals': '.rc2 svg, .tp table, .pk table',
        'invisible-structure': '.pn .spin, .pn .state-spin',
        'board-wrong': boardId.startsWith('Mobile-32-') ? '.pg, .p1body, .p1bar, .p1dl' : /^(Cmd-26|Mobile-48)-/.test(boardId) ? '.dft2 .gd, .fs.nlx .gd' : undefined,
    };
    const result: Partial<Record<DifferenceClass, DifferenceScope>> = {};
    for (const kind of classes) {
        const selector = selectors[kind];
        if (!selector) continue;
        const snapshots = (await Promise.all([elements(original, false, [selector], root), elements(regen, false, [selector], root)])).flat();
        const matched = snapshots.filter(item => item.path && item.selectors.includes(selector));
        result[kind] = {
            paths: [...new Set(matched.map(item => item.path))],
            boxes: matched.filter(item => (kind !== 'real-input-text' || item.tag === 'INPUT' || item.tag === 'TEXTAREA') && !(kind === 'board-wrong' && boardId.startsWith('Mobile-32-') && (item.classes.includes('pg') || item.classes.includes('p1body')))).map(item => {
                const [left, top, width, height] = item.rect;
                return { left, top, right: left + width, bottom: top + height };
            }),
        };
    }
    return result;
}
