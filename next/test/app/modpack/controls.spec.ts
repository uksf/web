import { expect, test, type Page } from '@playwright/test';
import { auditControls, horizontalOverflow, type ControlProblem } from '../control-audit';
import { now, workshopMods } from './fixtures';
import { mockModpack } from './mock-modpack';

type Found = { at: string; problems: ControlProblem[] };

const paths = [
    '/modpack/guide',
    '/modpack/releases',
    '/modpack/releases?version=5.24.2',
    '/modpack/builds-dev',
    '/modpack/builds-dev?build=build-964&log=true',
    '/modpack/builds-dev?build=build-963&log=true&step=3&line=2',
    '/modpack/builds-rc',
    '/modpack/workshop'
];
const widths = [320, 375, 640, 768, 1024, 1280, 1440, 1920];

const landmarks: Record<string, string> = {
    '/modpack/guide': 'Install Arma3Sync',
    '/modpack/releases': '5.24.3',
    '/modpack/releases?version=5.24.2': '5.24.2',
    '/modpack/builds-dev': '#964',
    '/modpack/builds-dev?build=build-964&log=true': 'Build UKSF',
    '/modpack/builds-dev?build=build-963&log=true&step=3&line=2': 'Sources',
    '/modpack/builds-rc': '5.24.3',
    '/modpack/workshop': '@CBA_A3'
};

async function requireContent(page: Page, text: string, dialog = false, timeout = 5000) {
    const root = dialog ? page.getByRole('dialog') : page.getByTestId('modpack');
    await expect(root).toContainText(text, { timeout });
}

async function audit(page: Page, at: string, found: Found[], landmark: string, dialog = false) {
    await requireContent(page, landmark, dialog);
    const problems = await auditControls(page);
    const overflow = await horizontalOverflow(page);
    if (overflow > 0) problems.push({ tag: 'html', className: '', text: '', reason: `horizontal overflow ${overflow}px` });
    if (problems.length) found.push({ at, problems });
}

for (const width of widths) {
    test(`modpack pages have real controls and no overflow at ${width}px`, async ({ page }) => {
        test.setTimeout(90000);
        await page.clock.setFixedTime(now);
        await page.setViewportSize({ width, height: 900 });
        await mockModpack(page, 'admin', data => { data.mods = workshopMods(true); });
        const found: Found[] = [];
        for (const path of paths) {
            await page.goto(path);
            await audit(page, path, found, landmarks[path]);
        }
        expect(found).toEqual([]);
    });
}

test('open modpack dialogs have real controls', async ({ page }) => {
    await page.clock.setFixedTime(now);
    await page.setViewportSize({ width: 1280, height: 900 });
    await mockModpack(page, 'admin', data => { data.mods = workshopMods(true); });
    const found: Found[] = [];
    await page.goto('/modpack/builds-dev');
    await page.getByRole('button', { name: 'New build' }).click();
    await audit(page, 'new build', found, 'Commit ID', true);
    await page.goto('/modpack/workshop');
    await page.getByRole('button', { name: 'Install mod' }).click();
    await audit(page, 'install mod', found, 'Steam ID or Workshop link', true);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Select files to install' }).click();
    await audit(page, 'intervention', found, 'Select PBOs to install', true);
    await page.goto('/modpack/releases');
    await page.getByRole('button', { name: 'Edit draft' }).click();
    await audit(page, 'edit draft', found, 'Discard changes');
    expect(found).toEqual([]);
});

test('an empty modpack shell fails the layout sweep', async ({ page }) => {
    await page.setContent('<div data-testid="modpack"></div>');
    await expect(requireContent(page, '#964', false, 400)).rejects.toThrow();
});
