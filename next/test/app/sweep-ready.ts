import type { Page } from '@playwright/test';

export async function routeMarkerShown(page: Page, marker: string): Promise<boolean> {
    if (!marker) return false;
    return page.waitForFunction(bodyHasMarker, marker, { timeout: 10_000 }).then(() => true, () => false);
}

export function bodyHasMarker(marker: string): boolean {
    const main = document.querySelector('#main');
    if (!main || !marker) return false;
    const root = document.documentElement;
    const viewport = document.scrollingElement ?? root;
    const viewportStyle = getComputedStyle(getComputedStyle(root).overflow === 'visible' ? document.body : root);
    const userCanScroll = (scroller: Element, overflow: string) => scroller === viewport ? !['hidden', 'clip'].includes(overflow) : ['auto', 'scroll'].includes(overflow);

    const ignorePseudoElements = new CSSStyleSheet();
    ignorePseudoElements.replaceSync('*::before, *::after { pointer-events: none !important; }');

    const shown = (owner: Element, boxes: () => DOMRectList) => {
        const moved: { scroller: Element; left: number; top: number }[] = [];
        const centreOf = (box: DOMRect) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
        const bringToCentre = (index: number) => {
            for (let scroller: Element | null = owner; scroller; scroller = scroller.parentElement) {
                const { overflowX, overflowY } = scroller === viewport ? viewportStyle : getComputedStyle(scroller);
                const target = centreOf(boxes()[index]);
                const middle = centreOf(scroller === viewport ? new DOMRect(0, 0, innerWidth, innerHeight) : scroller.getBoundingClientRect());
                const left = userCanScroll(scroller, overflowX) ? target.x - middle.x : 0;
                const top = userCanScroll(scroller, overflowY) ? target.y - middle.y : 0;
                if (!left && !top) continue;
                moved.push({ scroller, left: scroller.scrollLeft, top: scroller.scrollTop });
                scroller.scrollBy({ left, top, behavior: 'instant' });
            }
        };
        document.adoptedStyleSheets.push(ignorePseudoElements);
        const found = [...boxes()].some((box, index) => {
            if (!box.width || !box.height) return false;
            bringToCentre(index);
            const { x, y } = centreOf(boxes()[index]);
            return owner.contains(document.elementFromPoint(x, y));
        });
        document.adoptedStyleSheets.pop();
        for (const { scroller, left, top } of moved.reverse()) scroller.scrollTo({ left, top, behavior: 'instant' });
        return found;
    };

    if ([...main.querySelectorAll('iframe')].some(frame => frame.title.includes(marker) && shown(frame, () => frame.getClientRects()))) return true;
    const pageLinks = 'nav:not([aria-label="Docs"]), [role="navigation"]';
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const parent = node.parentElement;
        const start = (node.textContent ?? '').indexOf(marker);
        if (!parent || start < 0 || parent.closest(pageLinks)) continue;
        const range = document.createRange();
        range.setStart(node, start);
        range.setEnd(node, start + marker.length);
        if (shown(parent, () => range.getClientRects())) return true;
    }
    return false;
}
