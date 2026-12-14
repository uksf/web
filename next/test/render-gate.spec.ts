import { expect, test } from '@playwright/test';
import { requireUsedFonts } from './render';

test('a used font that cannot load fails the render gate', async ({ page }) => {
    await page.setContent('<style>@font-face{font-family:Broken;src:url("http://127.0.0.1:1/missing.woff2")}p{font-family:Broken,sans-serif}</style><p>Visible text</p>');
    await expect(requireUsedFonts(page)).rejects.toThrow('used font faces failed to load');
});

test('an unreferenced broken face does not hide a used broken face', async ({ page }) => {
    await page.setContent('<style>@font-face{font-family:Unused;src:url("http://127.0.0.1:1/unused.woff2")}@font-face{font-family:Broken;src:url("http://127.0.0.1:1/missing.woff2")}p{font-family:Broken,sans-serif}</style><p>Visible text</p>');
    await expect(requireUsedFonts(page)).rejects.toThrow('used font faces failed to load');
});

test('an unused font that cannot load does not fail the render gate', async ({ page }) => {
    await page.setContent('<style>@font-face{font-family:Broken;src:url("http://127.0.0.1:1/missing.woff2")}</style><p>Visible text</p>');
    await expect(requireUsedFonts(page)).resolves.toBeUndefined();
});
