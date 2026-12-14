import { expect, test } from '@playwright/test';
import { applyPicks } from './picks';
import { compareElements, type ElementSnapshot } from './gate-utils';

test('the approved list width correction changes only the split column', async ({ page }) => {
    await page.setContent('<div class="m6split" style="display:grid;grid-template-columns:420px 1fr;width:1000px"><div>Member</div><div>Details</div></div><div class="u7split" style="display:grid;grid-template-columns:420px 1fr;width:1000px"><div>Unit</div><div>Details</div></div><div class="other" style="display:grid;grid-template-columns:420px 1fr;width:1000px"><div>Other</div><div>Details</div></div>');
    expect(await applyPicks(page, ['165-8B list 300px'])).toEqual({ '165-8B list 300px': 2 });
    await expect(page.locator('.m6split > div').first()).toHaveCSS('width', '300px');
    await expect(page.locator('.u7split > div').first()).toHaveCSS('width', '300px');
    await expect(page.locator('.other > div').first()).toHaveCSS('width', '420px');
    expect(await applyPicks(page, ['165-8B list 300px'])).toEqual({ '165-8B list 300px': 0 });
});

test('form control correspondence only excludes the named forced properties', () => {
    const original: ElementSnapshot = { path: '', tag: 'SPAN', classes: ['f'], properties: { 'overflow-x': 'visible', color: 'red' }, rect: [0, 0, 20, 20], selectors: ['.original'] };
    const control: ElementSnapshot = { ...original, tag: 'INPUT', properties: { 'overflow-x': 'clip', color: 'red' }, selectors: ['.control'] };
    const mapping = [{ original: '.original', live: '.control', formControl: true }];
    expect(compareElements([original], [control], true, mapping)).toEqual([]);
    expect(compareElements([original], [control], true, [{ original: '.original', live: '.control' }])).toContain(' overflow-x: visible != clip');
    expect(compareElements([original], [{ ...control, properties: { ...control.properties, color: 'blue' } }], true, mapping)).toContain(' color: red != blue');
    expect(compareElements([original], [control], false, mapping)).toContain(' overflow-x: visible != clip');
});

test('single-line text host geometry requires an exact vertical centre', () => {
    const host: ElementSnapshot = { path: '0', tag: 'SPAN', classes: [], properties: {}, rect: [0, 0, 100, 30], selectors: ['.host'], textRect: [2, 8, 40, 14] };
    const input: ElementSnapshot = { path: '0/0', tag: 'INPUT', classes: [], properties: {}, rect: [2, 0, 40, 30], contentRect: [2, 0, 40, 30], selectors: [] };
    const actualHost = { ...host, textRect: undefined };
    const mapping = [{ original: '.host', live: '.host', formControlTextHost: true }];
    expect(compareElements([host], [actualHost, input], true, mapping)).toEqual([]);
    expect(compareElements([host], [actualHost, { ...input, contentRect: [2, 0.25, 40, 30] }], true, mapping)).toContain('0: formControl text host geometry 2,8,40,14 != 2,0.25,40,30');
});

test('Chromium forces logical overflow to clip on an input despite explicit visible', async ({ page }) => {
    await page.setContent('<input style="overflow-x:visible!important;overflow-y:visible!important;overflow-block:visible!important;overflow-inline:visible!important">');
    const overflow = await page.locator('input').evaluate(element => {
        const style = getComputedStyle(element);
        return [style.overflowX, style.overflowY, style.overflowBlock, style.overflowInline];
    });
    expect(overflow).toEqual(['clip', 'clip', 'clip', 'clip']);
});
