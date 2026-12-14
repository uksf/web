import { expect, test } from '@playwright/test';
import { compareElements, type ElementSnapshot } from './gate-utils';

const font = { 'font-family': 'Archivo', 'font-size': '14px', 'font-weight': '400', 'line-height': '21px', 'letter-spacing': 'normal', color: 'red' };
const element = (path: string, tag: string, selectors: string[], rect: number[]): ElementSnapshot => ({ path, tag, selectors, rect, properties: font, classes: [] });

test('formControl text host matches the input to text and retains other children', () => {
    const original = [{ ...element('0', 'DIV', ['.original'], [0, 0, 100, 40]), textRect: [12, 10, 50, 21] }, element('0/0', 'I', [], [75, 10, 20, 20])];
    const host = element('0', 'DIV', ['.host'], [0, 0, 100, 40]);
    const input = { ...element('0/0', 'INPUT', [], [12, 10, 50, 21]), contentRect: [12, 10, 50, 21] };
    const icon = element('0/1', 'I', [], [75, 10, 20, 20]);
    const pair = { original: '.original', live: '.host', formControlTextHost: true };
    expect(compareElements(original, [host, input, icon], true, [pair])).toEqual([]);
    expect(compareElements(original, [host, { ...input, contentRect: [13, 10, 50, 21] }, icon], true, [pair])).toContain('0: formControl text host geometry 12,10,50,21 != 13,10,50,21');
    expect(compareElements(original, [host, { ...input, properties: { ...font, color: 'blue' } }, icon], true, [pair])).toContain('0: formControl text host color: red != blue');
    expect(compareElements(original, [host, input, icon], true)).not.toEqual([]);
});
