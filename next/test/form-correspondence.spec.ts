import { expect, test, type Page } from '@playwright/test';
import { compareElements, elements, formControlGlyphClip, type Correspondence, type ElementSnapshot } from './gate-utils';

const snapshot = (tag: string, selector: string, properties: Record<string, string>): ElementSnapshot => ({
    path: '', tag, classes: ['f'], properties, rect: [0, 0, 100, 20], selectors: [selector],
});

test('form control correspondence permits only Chrome-forced properties on listed pairs', () => {
    const original = snapshot('SPAN', '.original', { 'overflow-x': 'visible', 'overflow-inline': 'visible', color: 'red' });
    const control = snapshot('INPUT', '.control', { 'overflow-x': 'clip', 'overflow-inline': 'clip', color: 'red' });
    const pair = { original: '.original', live: '.control', formControl: true };
    expect(compareElements([original], [control], true, [pair])).toEqual([]);
    expect(compareElements([original], [control], true, [{ original: '.original', live: '.control' }])).toContain(' overflow-x: visible != clip');
    expect(compareElements([original], [control], true)).toContain(': unmatched element identity SPAN.f != INPUT.f');
    control.properties.color = 'blue';
    expect(compareElements([original], [control], true, [pair])).toContain(' color: red != blue');
    control.rect[2] = 101;
    expect(compareElements([original], [control], true, [pair])).toContain(' geometry: 0,0,100,20 != 0,0,101,20');
});

test('formControl text host checks text geometry and host styles', async ({ page }) => {
    await page.setContent('<style>.original,.actual{position:absolute;top:0;left:0}.host{display:flex;justify-content:center;width:100px;font:15px Arial}.host input{field-sizing:content;border:0;padding:0;font:inherit;color:inherit;line-height:inherit}</style><div class="original"><div class="host">14</div></div><div class="actual"><div class="host"><input value="14"></div></div>');
    const pair = { original: '.host', live: '.host', formControlTextHost: true };
    const original = await elements(page, false, ['.host'], '.original');
    const actual = await elements(page, false, ['.host'], '.actual');
    actual[0].classes = original[0].classes;
    expect(compareElements(original, actual, true, [pair])).toEqual([]);
    actual[2].contentRect![2] += 1;
    expect(compareElements(original, actual, true, [pair]).some(item => item.includes('formControl text host geometry'))).toBe(true);
    actual[1].properties['text-align'] = 'center';
    expect(compareElements(original, actual, true, [pair])).toContain('0 text-align: start != center');
});

const clipBox = { left: 100, top: 200, right: 300, bottom: 240, textTop: 208, textBottom: 228 };

test('formControl text host rejects extra content in the input wrapper', async ({ page }) => {
    await page.setContent('<div class="original"><div class="host">14</div></div><div class="actual"><div class="host"><span><input value="14"><b>extra</b></span></div></div>');
    const pair = { original: '.host', live: '.host', formControlTextHost: true };
    const original = await elements(page, false, ['.host'], '.original');
    const actual = await elements(page, false, ['.host'], '.actual');
    expect(compareElements(original, actual, true, [pair])).toContain('0: unmatched element formControl text host input');
});

test('formControl glyph clip rejects an unlisted pixel', () => {
    const rejections = formControlGlyphClip([{ x: 301, y: 216 }], [], { 'input#email': clipBox });
    expect(rejections).toEqual(['formControl glyph clip: unlisted pixel (301, 216)']);
});

test('formControl glyph clip rejects a listed pixel farther than 4px', () => {
    const rejections = formControlGlyphClip([{ x: 310, y: 216 }], [{ x: 310, y: 216, input: 'input#email' }], { 'input#email': clipBox });
    expect(rejections).toEqual(['formControl glyph clip: (310, 216) is not within 4px outside input#email on the text line']);
    expect(formControlGlyphClip([{ x: 301, y: 216 }], [{ x: 301, y: 216, input: 'input#email' }], { 'input#email': clipBox })).toEqual([]);
});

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

test('formControl text host rejects a second input', async ({ page }) => {
    const differences = await compare(page, '<span class="host"><i></i>Filter</span>', '<span class="host"><i></i><input placeholder="Filter"><input></span>');
    expect(differences.some(item => item.includes('unmatched element'))).toBe(true);
});

test('formControl text host rejects an input content box off by a quarter pixel', async ({ page }) => {
    const differences = await compare(page, '<span class="host"><i></i>Filter</span>', '<span class="host"><i></i><input placeholder="Filter"></span>', '.actual input{margin-left:0.25px}');
    expect(differences.some(item => item.includes('formControl text host geometry'))).toBe(true);
});

test('form-control correspondence rejects a field shifted by a quarter pixel', async ({ page }) => {
    const control: Correspondence = { original: '.host > span.val', live: '.host > input.val', kind: 'form-control' };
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

test('formControl text host rejects a vertical centre offset of a quarter pixel', async ({ page }) => {
    const differences = await compare(page, '<span class="host"><i></i>Filter</span>', '<span class="host"><i></i><input placeholder="Filter"></span>', '.actual input{transform:translateY(0.25px)}');
    expect(differences.some(item => item.includes('formControl text host geometry'))).toBe(true);
});

test('formControl text host accepts only an empty input in an empty text slot', async ({ page }) => {
    const original = '<span class="host"><i></i></span>';
    const css = '.actual input{position:absolute;width:0}';
    expect(await compare(page, original, '<span class="host"><input><i></i></span>', css)).toEqual([]);
    expect(await compare(page, original, '<span class="host"><input value="x"><i></i></span>', css)).toContain('0: formControl text host expected empty input');
    expect(await compare(page, original, '<span class="host"><input placeholder="x"><i></i></span>', css)).toContain('0: formControl text host expected empty input');
    expect((await compare(page, original, '<span class="host"><i></i><input></span>')).some(item => item.includes('unmatched element'))).toBe(true);
    expect((await compare(page, original, '<span class="host"><input><i></i></span>', '.actual input{position:absolute;left:250px;width:0}')).some(item => item.includes('empty slot geometry'))).toBe(true);
});

test('formControl text host retains the full rectangle check for textareas', async ({ page }) => {
    const differences = await compare(page, '<span class="host">Filter</span>', '<span class="host"><textarea>Filter</textarea></span>', '.host textarea{all:unset;font:inherit;color:inherit;width:36px;height:30px}');
    expect(differences.some(item => item.includes('formControl text host geometry'))).toBe(true);
});
