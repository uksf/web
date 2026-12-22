import { expect, test, type Page } from '@playwright/test';
import { conflictingIdentities, groupFindings, unexplained, type KnownFinding } from './sweep-known';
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

function backupEntry(path: string, nightlyWidth: number, subfolderWidth: number) {
    return `<div class="en"><div class="erow"><i class="mi">folder</i><span class="mono">${path}</span><button type="button" class="mi dlx" aria-label="Stop backing up ${path}">delete_outline</button></div><div class="erow"><button type="button" class="chk2" role="switch" style="width:${nightlyWidth}px;height:20px"><span class="tg2"></span>In the nightly run</button><button type="button" class="chk2" role="checkbox" style="width:${subfolderWidth}px;height:20px"><i class="mi">check_box</i>Include subfolders</button></div></div>`;
}

test('nested backup rows that share an identity and differ in size are refused', async ({ page }) => {
    const html = backupEntry('D:\\Example\\Folder 1', 134, 130) + backupEntry('D:\\Example\\Folder 2', 90, 80) + backupEntry('D:\\Example\\Folder 3', 110, 100);
    const groups = await groupsOf(page, html);
    const buttons = groups.find(group => group.invariant === 'size' && group.selector === 'button.chk2');
    if (!buttons) throw new Error(`nested backup rows produced no button.chk2 size findings: ${groups.map(group => group.selector).join(', ')}`);
    const conflicts = conflictingIdentities('size button.chk2', buttons.items);
    const nightly = conflicts.find(item => item.includes('button.chk2 "In the nightly run" in "In the nightly runcheck_boxInclude subfolders"'));
    expect(nightly, conflicts.join('\n') || 'no shared identity').toContain('carries 134x20 and 90x20');
});
