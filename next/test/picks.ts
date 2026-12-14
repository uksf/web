import type { Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

export const picks = {
    '165-8B list 300px': async (page: Page) => page.locator('.m6split, .u7split').evaluateAll(nodes => {
        let count = 0;
        for (const node of nodes) {
            const element = node as HTMLElement;
            if (getComputedStyle(element).gridTemplateColumns.split(' ')[0] !== '300px') {
                element.style.setProperty('grid-template-columns', '300px minmax(0, 1fr)', 'important');
                count++;
            }
        }
        return count;
    }),
    '165-8B': async (page: Page) => page.locator('.m6split').evaluateAll(nodes => {
        for (const node of nodes) (node as HTMLElement).style.setProperty('grid-template-columns', '300px 1fr', 'important');
        return nodes.length;
    }),
    '164-168-Mod-4-list': async (page: Page) => {
        const source = await readFile('design/originals/screens/Mod-4-Dev-build.dc.html', 'utf8');
        const markup = source.match(/<div class="pn mbv">([\s\S]*?)<div class="pn mbd">/)![1].replace(/<\/div>$/, '').replace('class="on"', 'class=""');
        const rules = source.match(/\.add10\{padding:8px;[\s\S]*?\.mbs a \.n/)![0].replace(/\.mbs a \.n$/, '');
        await page.locator('.mbv').evaluate((element, content) => { element.innerHTML = content; }, markup);
        await page.evaluate(content => { const style = document.createElement('style'); style.textContent = content; document.body.append(style); }, rules + '.mbl{grid-template-columns:300px minmax(0,1fr)!important;gap:16px!important}');
        return 1;
    },
    '8B': async (page: Page) => page.locator('.btn, .qb.sm, .b2c, .b2.sm, .lu > .bt, .rqf .gb, .rqf .gd, .dft2 .gred, .nlx .wide, .dlg3.cc .cft .gr2, .kr.add .sbg, .kr.add .sbc, .qft .qb, .mwr .acts > a.gd, .mwr .acts > a.gb, .pm .act > a.gd, .pnav > a, .pm > a.gb').evaluateAll((nodes, selectors) => {
        const [request, org, modpack] = selectors as [string, string, string];
        let count = 0;
        for (const node of nodes) {
            const height = getComputedStyle(node).height;
            if (height !== '32px' && !(height === '46px' && node.matches(`${request}, ${org}`)) && !(height === '30px' && node.matches(org)) && !(height === '38px' && node.matches('.qft .qb')) && !(['44px', '46px'].includes(height) && node.matches(modpack))) continue;
            (node as HTMLElement).style.setProperty('height', '36px', 'important');
            count++;
        }
        return count;
    }, ['.rqf .gb, .rqf .gd, .dft2 .gred, .nlx .wide', '.dlg3.cc .cft .gr2, .kr.add .sbg, .kr.add .sbc', '.pm .act > a.gd, .pnav > a, .pm > a.gb']),
    '8B-apply-action': async (page: Page) => page.locator('.frm .btn').evaluateAll(nodes => {
        for (const node of nodes) (node as HTMLElement).style.setProperty('height', '36px', 'important');
        return nodes.length;
    }),
    '7C': async (page: Page) => page.locator('h1, h2, .ttl').evaluateAll(nodes => {
        let count = 0;
        for (const node of nodes) if (getComputedStyle(node).fontSize === '30px') {
            (node as HTMLElement).style.setProperty('font-size', '32px', 'important');
            count++;
        }
        return count;
    }),
    '186-D': async (page: Page) => page.locator('.nav2 > .nsi').evaluateAll(nodes => {
        for (const node of nodes) node.remove();
        return nodes.length;
    }),
    '149-9B': async (page: Page) => page.locator('.lr').evaluateAll(nodes => {
        let count = 0;
        for (const node of nodes) {
            const style = (node as HTMLElement).style;
            if (!style.gridTemplateColumns.startsWith('150px ')) continue;
            style.gridTemplateColumns = style.gridTemplateColumns.replace('150px ', '184px ');
            count++;
        }
        return count;
    }),
    '8B-ops': async (page: Page) => page.locator('.b1.sm, .b2.sm').evaluateAll(nodes => {
        let count = 0;
        for (const node of nodes) if (getComputedStyle(node).height === '32px') {
            (node as HTMLElement).style.setProperty('height', '36px', 'important');
            count++;
        }
        return count;
    }),
};

export type PickId = keyof typeof picks;

export async function applyPicks(page: Page, ids: PickId[]) {
    const counts: Record<string, number> = {};
    for (const id of ids) {
        if (!Object.hasOwn(picks, id)) throw new Error(`Unknown pick: ${id}`);
        counts[id] = await picks[id](page);
    }
    return counts;
}
