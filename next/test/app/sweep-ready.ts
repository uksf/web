import type { Page } from '@playwright/test';

export async function routeMarkerShown(page: Page, marker: string): Promise<boolean> {
    if (!marker) return false;
    return page.waitForFunction(bodyHasMarker, marker, { timeout: 10_000 }).then(() => true, () => false);
}

export function bodyHasMarker(marker: string): boolean {
    const main = document.querySelector('#main');
    if (!main || !marker) return false;
    const framed = [...main.querySelectorAll('iframe')].some(frame => frame.title.includes(marker) && frame.clientWidth > 0 && frame.clientHeight > 0);
    if (framed) return true;
    const pageLinks = 'nav:not([aria-label="Docs"]), [role="navigation"]';
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const parent = (node as Text).parentElement;
        if (!parent || !(node.textContent ?? '').includes(marker)) continue;
        if (parent.closest(pageLinks)) continue;
        const computed = getComputedStyle(parent);
        if (computed.display === 'none' || computed.visibility === 'hidden') continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const box = range.getBoundingClientRect();
        if (box.width > 0 && box.height > 0) return true;
    }
    return false;
}
