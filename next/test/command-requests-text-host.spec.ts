import { expect, test, type Page } from '@playwright/test';
import { compareElements, elements, type Correspondence } from './gate-utils';

const fieldCss = '<style>.original,.actual{position:absolute;top:0;left:0}.host{display:flex;align-items:center;gap:8px;width:200px;font:15px Arial;color:rgb(200,190,170)}.host input{all:unset;field-sizing:content;font:inherit;color:inherit;line-height:inherit}.host input::placeholder{color:rgb(200,190,170)}.host i{width:20px;height:20px}</style>';
const pair: Correspondence = { original: '.host', live: '.host', kind: 'formControlTextHost' };

async function compare(page: Page, original: string, actual: string, css = '') {
    await page.setContent(`${fieldCss}<style>${css}</style><div class="original">${original}</div><div class="actual">${actual}</div>`);
    return compareElements(await elements(page, false, ['.host'], '.original'), await elements(page, false, ['.host'], '.actual'), true, [pair], ['original', 'actual']);
}

test('formControl text host maps a bare date fragment to an input at child 0', async ({ page }) => {
    expect(await compare(page, '<div class="host">14</div>', '<div class="host"><input value="14"></div>', '.host{justify-content:center;width:100px}')).toEqual([]);
});

test('formControl text host checks host styles beside the input', async ({ page }) => {
    const differences = await compare(page, '<div class="host">14</div>', '<div class="host"><input value="14"></div>', '.actual .host{text-align:center}');
    expect(differences).toContain('0 text-align: start != center');
});

test('formControl text host maps bare text after an icon to an input in the text slot', async ({ page }) => {
    expect(await compare(page, '<span class="host"><i></i>Filter<b>x</b></span>', '<span class="host"><i></i><input placeholder="Filter"><b>x</b></span>')).toEqual([]);
});

test('formControl text host rejects extra content in an input wrapper', async ({ page }) => {
    const differences = await compare(page, '<div class="host">14</div>', '<div class="host"><span><input value="14"><b>extra</b></span></div>');
    expect(differences).toContain('0: unmatched element formControl text host input');
});

test('formControl text host rejects text style differences', async ({ page }) => {
    const differences = await compare(page, '<div class="host">14</div>', '<div class="host"><input value="14"></div>', '.actual input{font-weight:700}');
    expect(differences).toContain('0: formControl text host font-weight: 400 != 700');
});

test('formControl text host rejects an input outside the original text slot', async ({ page }) => {
    const differences = await compare(page, '<span class="host"><i></i>Filter</span>', '<span class="host"><input placeholder="Filter"><i></i></span>');
    expect(differences).toContain('0: unmatched element formControl text host input');
});

test('formControl text host rejects a second input', async ({ page }) => {
    const differences = await compare(page, '<span class="host"><i></i>Filter</span>', '<span class="host"><i></i><input placeholder="Filter"><input></span>');
    expect(differences.some(item => item.includes('unmatched element'))).toBe(true);
});

test('formControl text host rejects an input content box off by a quarter pixel', async ({ page }) => {
    const differences = await compare(page, '<span class="host"><i></i>Filter</span>', '<span class="host"><i></i><input placeholder="Filter"></span>', '.actual input{margin-left:0.25px}');
    expect(differences.some(item => item.includes('formControl text host geometry'))).toBe(true);
});

test('form-control correspondence rejects a field shifted by a quarter pixel', async ({ page }) => {
    const control: Correspondence = { original: '.host > span.val', live: '.host > input.val', formControl: true };
    const geometry = async (shift: string) => {
        await page.setContent(`${fieldCss}<style>.host span.val{display:inline-block}.actual input{margin-left:${shift}}</style><div class="original"><div class="host"><span class="val">28/10/2026</span></div></div><div class="actual"><div class="host"><input class="val" value="28/10/2026"></div></div>`);
        const differences = compareElements(await elements(page, false, [control.original], '.original'), await elements(page, false, [control.live], '.actual'), true, [control], ['original', 'actual']);
        return differences.filter(item => item.startsWith('0/0 geometry:'));
    };
    expect(await geometry('0px')).toEqual([]);
    expect(await geometry('0.25px')).toHaveLength(1);
});

test('formControl text host compares an empty input by its placeholder colour', async ({ page }) => {
    const differences = await compare(page, '<span class="host"><i></i>Filter</span>', '<span class="host"><i></i><input placeholder="Filter"></span>', '.actual input::placeholder{color:rgb(1,2,3)}');
    expect(differences).toContain('0: formControl text host color: rgb(200, 190, 170) != rgb(1, 2, 3)');
});

test('formControl text host compares a filled input by its colour', async ({ page }) => {
    const differences = await compare(page, '<span class="host"><i></i>Zimmerman</span>', '<span class="host"><i></i><input value="Zimmerman"></span>', '.actual input{color:rgb(1,2,3)}');
    expect(differences).toContain('0: formControl text host color: rgb(200, 190, 170) != rgb(1, 2, 3)');
});

test('Chromium forces visible overflow on text inputs to clip', async ({ page }) => {
    await page.setContent('<input style="overflow:visible">');
    const values = await page.locator('input').evaluate(element => {
        const style = getComputedStyle(element);
        return [style.overflowX, style.overflowY, style.overflowBlock, style.overflowInline];
    });
    expect(values).toEqual(['clip', 'clip', 'clip', 'clip']);
});
