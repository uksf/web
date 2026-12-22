import { expect, test, type Page } from '@playwright/test';
import { groupFindings, unexplained, type Finding } from './sweep-known';
import { controlProblems } from './sweep-measure';

const base = '<style>body{margin:0}*{box-sizing:border-box}</style>';

async function verdict(page: Page, html: string) {
    await page.setContent(base + html);
    const findings = await page.evaluate(controlProblems) as Finding[];
    return unexplained('/measure-probe', '1440x900', groupFindings(findings));
}

test('220x0 password fails the sweep verdict', async ({ page }) => {
    const failures = await verdict(page, '<input type="password" aria-label="Password" style="width:220px;height:0;border:0;padding:0;min-height:0">');
    expect(failures.join('\n'), '220x0 password must fail').toContain('220x0');
});

test('0x0 password fails the sweep verdict', async ({ page }) => {
    const failures = await verdict(page, '<input type="password" aria-label="Password" style="width:0;height:0;border:0;padding:0;min-height:0">');
    expect(failures.join('\n'), '0x0 password must fail').toContain('0x0');
});

test('8px missions file row fails the sweep verdict', async ({ page }) => {
    const failures = await verdict(page, '<div class="tr" data-testid="file-row" style="display:grid;align-items:center;grid-template-columns:1fr 120px;height:8px"><span>kr_iron_wake.pbo</span><button style="height:34px">Download</button></div>');
    expect(failures.join('\n'), '8px file-row must fail').toContain('kr_iron_wake.pbo');
});

test('collapsed visible file input fails the sweep verdict', async ({ page }) => {
    const failures = await verdict(page, '<input type="file" aria-label="Import" style="width:235px;height:0;border:0;padding:0">');
    expect(failures.join('\n'), 'visible file input at 235x0 must fail').toContain('235x0');
});

test('honeypot stays exempt', async ({ page }) => {
    const failures = await verdict(page, '<input type="text" class="app-honeypot" name="formName" aria-hidden="true" tabindex="-1" autocomplete="off">');
    expect(failures, 'honeypot must not be a size finding').toEqual([]);
});

test('hidden wav picker stays exempt', async ({ page }) => {
    const failures = await verdict(page, '<input class="vh" type="file" accept="audio/wav,.wav" tabindex="-1" aria-label="Mood recording">');
    expect(failures, 'hidden wav picker must not be a size finding').toEqual([]);
});

test('clipped svg icon button fails the sweep verdict', async ({ page }) => {
    const failures = await verdict(page, '<button aria-label="Delete" style="display:block;padding:0;border:0;width:20px;height:12px;overflow:hidden"><svg width="20" height="20"><rect width="20" height="20" /></svg></button>');
    expect(failures.join('\n'), '20x20 glyph in a 20x12 button must fail').toContain('glyph');
});

test('visible 18x18 icon button passes the sweep verdict', async ({ page }) => {
    const failures = await verdict(page, '<button aria-label="Close" style="display:block;padding:0;border:0;width:18px;height:18px;overflow:visible"><svg width="18" height="18"><rect width="18" height="18" /></svg></button>');
    expect(failures, '18x18 icon button must pass').toEqual([]);
});

test('text cut short by a line clamp passes the sweep verdict', async ({ page }) => {
    const failures = await verdict(page, '<button style="display:block;width:120px;padding:0"><span style="display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden">A discharge request approved for a member who was inactive for eight weeks</span></button>');
    expect(failures).toEqual([]);
});

test('text cut off without a line clamp fails the sweep verdict', async ({ page }) => {
    const failures = await verdict(page, '<button style="display:block;width:120px;padding:0"><span style="display:block;height:36px;overflow:hidden">A discharge request approved for a member who was inactive for eight weeks</span></button>');
    expect(failures.join('\n')).toContain('clip');
});
