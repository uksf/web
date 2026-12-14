import { expect, test } from '@playwright/test';

for (const { kind, route, labels } of [
    { kind: 'rank add', route: '/command/ranks/add', labels: ['Name', 'Abbreviation', 'TeamSpeak group', 'Discord role ID'] },
    { kind: 'rank insert', route: '/command/ranks/insert', labels: ['Name', 'Abbreviation', 'TeamSpeak group', 'Discord role ID'] },
    { kind: 'rank edit', route: '/command/ranks/edit', labels: ['Name', 'Abbreviation', 'TeamSpeak group', 'Discord role ID'] },
    { kind: 'role', route: '/command/roles/add', labels: ['Role name'] },
    { kind: 'training', route: '/command/training/add', labels: ['Training', 'Short name', 'TeamSpeak'] },
]) {
    test(`${kind} fields display their own editable text`, async ({ page }) => {
        await page.goto(`/__boards${route}`);
        for (const label of labels) {
            const input = page.getByRole('textbox', { name: label, exact: true });
            const value = `Typed ${label} ${'long editable text '.repeat(20)}`;
            await input.fill(value);
            await expect(input).toHaveValue(value);
            await expect(input).toBeVisible();
            if (kind.startsWith('rank')) {
                const field = input.locator('xpath=../..');
                const inputBox = await input.boundingBox();
                const fieldBox = await field.boundingBox();
                expect(inputBox?.width).toBe(fieldBox?.width);
                expect(inputBox?.height).toBe(fieldBox?.height);
                await field.click({ position: { x: fieldBox!.width - 1, y: fieldBox!.height / 2 } });
                await expect(input).toBeFocused();
            }
            await expect(input).toHaveCSS('opacity', '1');
            const style = await input.evaluate(element => ({ color: getComputedStyle(element).color, caret: getComputedStyle(element).caretColor, scroll: element.scrollLeft }));
            expect(style.color).not.toMatch(/transparent|rgba\([^)]*,\s*0\)/);
            expect(style.caret).not.toMatch(/transparent|rgba\([^)]*,\s*0\)/);
            expect(style.scroll).toBeGreaterThan(0);
        }
    });
}
