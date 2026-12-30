import type { Page } from '@playwright/test';
import { HttpResponse } from 'msw';

export function gate() {
    let open = () => undefined as void;
    const held = new Promise<void>(resolve => { open = resolve; });
    return { open: () => open(), held, ok: async () => { await held; return new HttpResponse(null, { status: 200 }); } };
}

export const spinning = (page: Page) => page.locator('button[aria-busy="true"]').evaluateAll(nodes => nodes.map(node => {
    const copy = node.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('.mi').forEach(icon => icon.remove());
    return node.getAttribute('aria-label') ?? copy.textContent!.trim();
}));

export async function holdWrites(page: Page, url: string, method: string) {
    const write = gate();
    await page.route(url, async route => {
        if (route.request().method() !== method) return route.fallback();
        await write.held;
        return route.fallback();
    });
    return write;
}
