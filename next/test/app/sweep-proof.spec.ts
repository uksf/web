import { expect, test, type Page } from '@playwright/test';
import { mockApi } from './mock-api';
import { controlProblems } from './sweep-measure';
import { sweepHandlers } from './sweep-fixtures';

async function open(page: Page, path: string, role: 'guest' | 'admin') {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockApi(page, { role, extra: sweepHandlers() });
    await page.goto(path);
    await page.locator('#main').waitFor();
}

test('size check catches a zero-height password field', async ({ page }) => {
    await open(page, '/login', 'guest');
    await page.locator('input[type="password"]').evaluate(element => {
        element.style.height = '0';
        element.style.minHeight = '0';
        element.style.padding = '0';
        element.style.border = '0';
    });
    const problems = await page.evaluate(controlProblems);
    expect(problems.find(item => item.invariant === 'size' && item.detail.includes('password') && item.detail.endsWith('x0')), problems.map(item => item.detail).join('\n')).toBeTruthy();
});

test('size check catches a compressed list row', async ({ page }) => {
    await open(page, '/admin/backups', 'admin');
    await page.locator('#main .erow').first().evaluate(element => {
        element.style.height = '8px';
        element.style.minHeight = '8px';
        element.style.padding = '0';
        element.style.border = '0';
        element.style.boxSizing = 'border-box';
    });
    const problems = await page.evaluate(controlProblems);
    expect(problems.find(item => item.invariant === 'size' && item.value === 8), problems.map(item => item.detail).join('\n')).toBeTruthy();
});
