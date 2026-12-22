import { expect, test, type Page } from '@playwright/test';
import { groupFindings, unexplained, type KnownFinding } from './sweep-known';
import { controlProblems } from './sweep-measure';

const base = '<style>body{margin:0}*{box-sizing:border-box}input,button{display:block;border:0;padding:0;height:21px}</style>';
const route = '/identity-probe';
const viewport = '1440x900';

async function groupsOf(page: Page, html: string) {
    await page.setContent(`${base}<main id="main">${html}</main>`);
    return groupFindings(await page.evaluate(controlProblems));
}

async function verdict(page: Page, before: string, after: string) {
    const known: KnownFinding[] = (await groupsOf(page, before)).map((group, index) => ({ id: `k${index}`, route, invariant: group.invariant, selector: group.selector, at: { [viewport]: group } }));
    expect(known.length, 'the first page must have findings').toBeGreaterThan(0);
    return unexplained(route, viewport, await groupsOf(page, after), known).join('\n');
}

const field = (label: string, width: number, type = 'text') => `<div class="cf"><label for="_r_${label}_">${label}</label><div><input id="_r_${label}_" type="${type}" class="ph" style="width:${width}px"></div></div>`;
const backup = (path: string, width = 200) => `<div class="en"><div>${path}</div><button class="tlk" style="width:${width}px">Add rule</button></div>`;

test('exchanged Key and Item measurements fail the sweep verdict', async ({ page }) => {
    const failures = await verdict(page, field('Key', 24) + field('Item', 28), field('Key', 28) + field('Item', 24));
    expect(failures).toContain('input.ph[type=text][Key] in "Key" = 28x21');
});

test('a mission field replaced by another field of the same size fails the sweep verdict', async ({ page }) => {
    const failures = await verdict(page, field('Name', 72) + field('Map', 90), field('Codename', 72) + field('Map', 90));
    expect(failures).toContain('input.ph[type=text][Codename] in "Codename" = 72x21');
});

test('a field that changes only its type fails the sweep verdict', async ({ page }) => {
    const failures = await verdict(page, field('Start', 120), field('Start', 120, 'date'));
    expect(failures).toContain('input.ph[type=date][Start] = 120x21');
});

test('a backup control that moves to another record fails the sweep verdict', async ({ page }) => {
    const failures = await verdict(page, backup('D:/Example/one') + backup('D:/Example/two'), backup('D:/Example/one') + backup('D:/Example/three'));
    expect(failures).toContain('button.tlk "Add rule" in "D:/Example/threeAdd rule" = 200x21');
});

test('exchanged measurements of the same control in two records fail the sweep verdict', async ({ page }) => {
    const failures = await verdict(page, backup('D:/Example/one', 200) + backup('D:/Example/two', 210), backup('D:/Example/one', 210) + backup('D:/Example/two', 200));
    expect(failures).toContain('button.tlk "Add rule" in "D:/Example/oneAdd rule" = 210x21');
});

test('an unchanged list in another order passes the sweep verdict', async ({ page }) => {
    expect(await verdict(page, backup('D:/Example/one', 200) + backup('D:/Example/two', 210), backup('D:/Example/two', 210) + backup('D:/Example/one', 200))).toBe('');
});
