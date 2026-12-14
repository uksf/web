import { expect, test } from '@playwright/test';
import { renderPage } from './render';
import { compareElements, designDifferences, elements, formControlGlyphClip } from './gate-utils';

const clipBox = { left: 100, top: 200, right: 300, bottom: 240, textTop: 208, textBottom: 228 };

test('formControl glyph clip rejects an unlisted pixel', () => {
    const rejections = formControlGlyphClip([{ x: 301, y: 216 }], [], { 'input#email': clipBox });
    expect(rejections).toEqual(['formControl glyph clip: unlisted pixel (301, 216)']);
});

test('formControl glyph clip rejects a listed pixel farther than 4px', () => {
    const rejections = formControlGlyphClip([{ x: 310, y: 216 }], [{ x: 310, y: 216, input: 'input#email' }], { 'input#email': clipBox });
    expect(rejections).toEqual(['formControl glyph clip: (310, 216) is not within 4px outside input#email on the text line']);
    expect(formControlGlyphClip([{ x: 301, y: 216 }], [{ x: 301, y: 216, input: 'input#email' }], { 'input#email': clipBox })).toEqual([]);
});

const halfBox = { left: 205.5, top: 257, right: 276.5, bottom: 278, textTop: 257, textBottom: 278 };

test('formControl glyph clip accepts the pixel column that straddles a fractional content edge', () => {
    const clips = [{ x: 205, y: 265, input: '#loa-end' }, { x: 276, y: 265, input: '#loa-end' }];
    expect(formControlGlyphClip([{ x: 205, y: 265 }, { x: 276, y: 265 }], clips, { '#loa-end': halfBox })).toEqual([]);
});

test('formControl glyph clip rejects a listed pixel fully inside the content box', () => {
    const rejections = formControlGlyphClip([{ x: 206, y: 265 }], [{ x: 206, y: 265, input: '#loa-end' }], { '#loa-end': halfBox });
    expect(rejections).toEqual(['formControl glyph clip: (206, 265) is not within 4px outside #loa-end on the text line']);
});

test('design differences keep glyph clip rejections beside element differences', async ({ page }) => {
    await page.setContent('<div class="vh"><input id="field" value="14"></div>');
    const board = { correspondences: [], root: '.vh', ignoredRootClasses: [], glyphClips: [{ x: 500, y: 500, input: '#field' }] };
    const result = await designDifferences(page, page, board, [{ x: 3, y: 4 }]);
    expect(result).toEqual({ diffs: ['formControl glyph clip: unlisted pixel (3, 4)'], clipped: false });
});

test('sign-in controls accept credentials and reveal the password', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/public/sign-in', 1440, 900, false);
    const email = page.getByLabel('Email Address');
    const password = page.getByLabel('Password *', { exact: true });
    const submit = page.getByRole('button', { name: 'Sign in', exact: true });
    await expect(submit).toBeDisabled();
    await email.fill('member@example.com');
    await password.fill('secure-password', { force: true });
    await expect(submit).toBeEnabled();
    await page.getByRole('button', { name: 'Show password' }).click();
    await expect(password).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Hide password' }).click();
    await expect(password).toHaveAttribute('type', 'password');
    const staySignedIn = page.getByRole('checkbox', { name: 'Stay signed in' });
    await expect(staySignedIn).toBeChecked();
    await staySignedIn.click();
    await expect(staySignedIn).not.toBeChecked();
    await context.close();
});

test('form control correspondence still detects visual changes', async ({ page }) => {
    await page.setContent('<main class="vh"><span class="field" style="padding: 0; color: black">hello</span></main>');
    const expected = await elements(page, false, ['.field']);
    const correspondence = [{ original: '.field', live: '.field', kind: 'form-control' as const }];
    await page.setContent('<main class="vh"><input class="field" value="hello" style="padding: 5px; color: black"></main>');
    const differences = compareElements(expected, await elements(page, false, ['.field']), true, correspondence);
    expect(differences.some(diff => diff.includes('padding-left'))).toBe(true);
});

test('request reset sends the entered email', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/public/reset', 1440, 900, false);
    const email = page.getByLabel('Email Address');
    const submit = page.getByRole('button', { name: 'Send reset link' });
    await expect(email).toHaveValue('tom.mercer@example.com');
    await expect(submit).toBeEnabled();
    await email.fill('');
    await expect(submit).toBeDisabled();
    await context.close();
});

test('new password stays disabled until the two passwords match', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/public/reset/password', 1440, 900, false);
    const submit = page.getByRole('button', { name: 'Set password and sign in' });
    await expect(submit).toBeEnabled();
    await page.getByLabel('Confirm new password').fill('different-password');
    await expect(submit).toBeDisabled();
    await page.getByRole('checkbox', { name: 'Stay signed in' }).click();
    await expect(page.getByRole('checkbox', { name: 'Stay signed in' })).not.toBeChecked();
    await context.close();
});

test('reset confirmation displays its fixture and links back to sign in', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/public/reset-requested', 1440, 900, false);
    await expect(page.getByText('tom.mercer@example.com')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Return to sign in' })).toHaveAttribute('href', '/public/sign-in');
    await context.close();
});

test('formControl glyph clip permits only listed straddling edge columns', () => {
    const box = { left: 205.5, top: 257, right: 276.5, bottom: 278, textTop: 257, textBottom: 278 };
    const clips = [{ x: 205, y: 265, input: '#field' }, { x: 276, y: 265, input: '#field' }];
    expect(formControlGlyphClip(clips, clips, { '#field': box })).toEqual([]);
    expect(formControlGlyphClip([{ x: 206, y: 265 }], [{ x: 206, y: 265, input: '#field' }], { '#field': box })).toEqual(['formControl glyph clip: (206, 265) is not within 4px outside #field on the text line']);
    expect(formControlGlyphClip([{ x: 205, y: 266 }], clips, { '#field': box })).toEqual(['formControl glyph clip: unlisted pixel (205, 266)']);
});
