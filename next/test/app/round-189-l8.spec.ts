import { expect, test, type Locator, type Page } from '@playwright/test';
import { adminApi, route } from './admin/admin-mocks';
import { auditRows, paged } from './admin/log-fixtures';
import { mockModpack } from './modpack/mock-modpack';
import { openServers } from './ops-servers/setup';

const shots = {
    start: 'C:/Users/Tim/.agent-scratch/review/l8-audit-800-start.png',
    end: 'C:/Users/Tim/.agent-scratch/review/l8-audit-800-end.png'
};

type Edge = {
    overflow: number;
    left: boolean;
    right: boolean;
    hit: string;
    covers: string;
    text: string;
};

async function audit(page: Page) {
    await adminApi(page, recorder => [route(recorder, 'get', '/logging/audit', paged(auditRows, 1482))]);
    await page.goto('/admin/audit');
}

async function readEdge(nav: Locator, at: 'start' | 'end'): Promise<Edge> {
    return nav.evaluate((el, end) => {
        if (end) el.scrollLeft = el.scrollWidth;
        else el.scrollLeft = 0;
        el.dispatchEvent(new Event('scroll'));
        const tabs = [...el.querySelectorAll('a')];
        const tab = tabs[tabs.length - 1];
        const range = document.createRange();
        range.selectNodeContents(tab);
        const rects = [...range.getClientRects()].filter(rect => rect.width > 0 && rect.height > 0);
        const text = rects[rects.length - 1];
        const x = text.right - 1;
        const y = text.top + text.height / 2;
        const hit = document.elementFromPoint(x, y);
        const shown = (node: Element) => {
            const style = getComputedStyle(node);
            if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) < 0.05) return false;
            const box = node.getBoundingClientRect();
            return box.width > 1 && box.height > 1;
        };
        const covers = [...el.querySelectorAll('.tfd')].filter(node => {
            if (!shown(node)) return false;
            const box = node.getBoundingClientRect();
            return box.left < text.right - 0.5 && box.right > text.left + 0.5 && box.top < text.bottom && box.bottom > text.top;
        }).map(node => node.className.trim());
        const mask = getComputedStyle(el).maskImage;
        const faded = (side: 'left' | 'right') => mask !== 'none' && (side === 'left' ? /rgba\(0,\s*0,\s*0,\s*0\)\s*0%/.test(mask) : /rgba\(0,\s*0,\s*0,\s*0\)\s*100%/.test(mask));
        const chevron = (side: 'left' | 'right') => [...el.querySelectorAll(side === 'left' ? '.tfd.l' : '.tfd:not(.l)')].some(shown);
        return {
            overflow: el.scrollWidth - el.clientWidth,
            left: faded('left') || chevron('left'),
            right: faded('right') || chevron('right'),
            hit: hit && tab.contains(hit) ? 'tab' : hit ? `${hit.tagName}.${hit.className}` : 'none',
            covers: covers.join(','),
            text: tab.textContent ?? ''
        };
    }, at === 'end');
}

async function edges(page: Page, label: string, navName: string, shot = false) {
    const nav = page.getByRole('navigation', { name: navName });
    await expect(nav).toBeVisible();
    for (const width of [1440, 1000, 800, 640]) {
        await page.setViewportSize({ width, height: 900 });
        await expect.poll(() => nav.evaluate(el => el.clientWidth)).toBeGreaterThan(80);
        const start = await readEdge(nav, 'start');
        const end = await readEdge(nav, 'end');
        if (shot && width === 800) {
            await readEdge(nav, 'start');
            await nav.screenshot({ path: shots.start });
            await readEdge(nav, 'end');
            await nav.screenshot({ path: shots.end });
        }
        if (width === 1440 || start.overflow <= 1) {
            expect(start.left || start.right || end.left || end.right, `${label} ${width} shows an indicator ${JSON.stringify({ start, end })}`).toBe(false);
            continue;
        }
        expect.soft(start.overflow, `${label} ${width} tabs do not overflow (${start.overflow}px)`).toBeGreaterThan(1);
        expect.soft(start.right, `${label} ${width} start hides the right edge ${JSON.stringify(start)}`).toBe(true);
        expect.soft(start.left, `${label} ${width} start also indicates the left edge ${JSON.stringify(start)}`).toBe(false);
        expect.soft(end.hit, `${label} ${width} end hit ${end.hit} on ${end.text}, cover ${end.covers || 'none'}`).toBe('tab');
        expect.soft(end.covers, `${label} ${width} end ${end.covers || 'nothing'} covers ${end.text}`).toBe('');
    }
}

test('admin audit tab edges are owned by the page header above the phone breakpoint', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await audit(page);
    await edges(page, 'Admin Audit', 'Admin', true);
});

test('operations servers tab edges are owned by the page header above the phone breakpoint', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openServers(page);
    await edges(page, 'Operations Servers', 'Operations');
});

test('modpack releases tab edges are owned by the page header above the phone breakpoint', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockModpack(page, 'admin');
    await page.goto('/modpack/releases');
    await edges(page, 'Modpack Releases', 'Modpack');
});

const paint = ['display', 'position', 'width', 'height', 'right', 'left', 'marginLeft', 'marginRight', 'backgroundImage', 'opacity', 'zIndex', 'pointerEvents', 'justifyContent', 'color', 'visibility', 'animationName'] as const;

test('phone tab indicators keep the base elements and computed styles', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const read = () => page.evaluate(keys => {
        const nodes = [...document.querySelectorAll('.p1tabs .tfd')];
        return nodes.map(node => {
            const style = getComputedStyle(node);
            const icon = node.querySelector('.mi');
            const iconStyle = icon ? getComputedStyle(icon) : null;
            const paintOf = (item: CSSStyleDeclaration) => Object.fromEntries(keys.map(key => [key, item[key as keyof CSSStyleDeclaration]]));
            return { className: node.className, ...paintOf(style), icon: iconStyle ? paintOf(iconStyle) : null };
        });
    }, paint);
    await audit(page);
    await expect(page.locator('.admin.phone .p1tabs .tfd')).toHaveCount(2);
    const admin = await read();
    await openServers(page);
    await expect(page.locator('.ops-phone .p1tabs .tfd')).toHaveCount(1);
    const servers = await read();
    await mockModpack(page, 'member');
    await page.goto('/modpack/guide');
    await expect(page.locator('.modpack-phone .p1tabs .tfd')).toHaveCount(2);
    const modpack = await read();
    const sign = (item: { className: string; display: string; position: string; width: string; right: string; left: string; marginLeft: string; marginRight: string; backgroundImage: string; opacity: string; zIndex: string; pointerEvents: string; justifyContent: string; color: string; animationName: string; icon: { display: string; width: string; height: string } | null }) =>
        [item.className, item.display, item.position, item.width, item.right, item.left, item.marginLeft, item.marginRight, item.backgroundImage, item.opacity, item.zIndex, item.pointerEvents, item.justifyContent, item.color, item.animationName, item.icon?.display, item.icon?.width, item.icon?.height].join('|');
    expect(admin.map(sign), `admin phone styles ${admin.map(sign).join('; ')}`).toEqual([
        'tfd l|flex|sticky|56px|auto|-6px|0px|-56px|linear-gradient(270deg, rgba(18, 16, 13, 0), rgb(18, 16, 13) 55%)|1|1|none|flex-start|rgb(201, 191, 171)|none|flex|32px|32px',
        'tfd|flex|sticky|56px|-6px|auto|-56px|0px|linear-gradient(90deg, rgba(18, 16, 13, 0), rgb(18, 16, 13) 55%)|1|1|none|flex-end|rgb(201, 191, 171)|none|flex|32px|32px'
    ]);
    expect(servers.map(sign), `servers phone styles ${servers.map(sign).join('; ')}`).toEqual([
        'tfd|flex|sticky|56px|-6px|auto|-56px|0px|linear-gradient(90deg, rgba(18, 16, 13, 0), rgb(18, 16, 13) 55%)|1|1|none|flex-end|rgb(201, 191, 171)|phone-tfd-r|flex|32px|32px'
    ]);
    expect(modpack.map(sign), `modpack phone styles ${modpack.map(sign).join('; ')}`).toEqual([
        'tfd l|flex|sticky|56px|auto|-6px|0px|-56px|linear-gradient(270deg, rgba(18, 16, 13, 0), rgb(18, 16, 13) 55%)|1|1|none|flex-start|rgb(201, 191, 171)|phone-tfd-l|flex|32px|32px',
        'tfd|flex|sticky|56px|-6px|auto|-56px|0px|linear-gradient(90deg, rgba(18, 16, 13, 0), rgb(18, 16, 13) 55%)|1|1|none|flex-end|rgb(201, 191, 171)|phone-tfd-r|flex|32px|32px'
    ]);
});
