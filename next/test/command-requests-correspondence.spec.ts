import { expect, test } from '@playwright/test';
import { compareElements, glyphClipPixelCount } from './gate-utils';
import { PNG } from 'pngjs';

test('form control correspondence skips only Chrome-forced properties', () => {
    const original = [{ tag: 'SPAN', path: 'root/0', classes: [], rect: [], selectors: ['span.field'], properties: { 'overflow-x': 'visible', 'overflow-y': 'visible', 'overflow-block': 'visible', 'overflow-inline': 'visible', '-webkit-text-security': 'none', width: '100px' } }];
    const live = [{ tag: 'INPUT', path: 'root/0', classes: [], rect: [], selectors: ['input.field'], properties: { 'overflow-x': 'clip', 'overflow-y': 'clip', 'overflow-block': 'clip', 'overflow-inline': 'clip', '-webkit-text-security': 'disc', width: '100px' } }];
    const pair = [{ original: 'span.field', live: 'input.field', formControl: true }];
    expect(compareElements(original, live, true, pair)).toEqual([]);
    expect(compareElements(original, live, false, pair)).toHaveLength(5);
    live[0].properties.width = '101px';
    expect(compareElements(original, live, true, pair)).toEqual(['root/0 width: 100px != 101px']);
    expect(compareElements(original, live, false, [{ original: 'span.field', live: 'input.field' }])).toContain('root/0 overflow-x: visible != clip');
});

test('formControl glyph clip accepts only listed pixels within four pixels of a real field content box', () => {
    const expected = new PNG({ width: 20, height: 20 });
    const actual = new PNG({ width: 20, height: 20 });
    const boxes = { '#field': { left: 8, right: 12, top: 4, bottom: 16, lineTop: 5, lineBottom: 15 } };
    const setPixel = (x: number, y: number) => actual.data[(y * 20 + x) * 4] = 255;
    setPixel(7, 10);
    expect(glyphClipPixelCount(expected, actual, [{ x: 7, y: 10, selector: '#field' }], boxes)).toBe(0);
    expect(glyphClipPixelCount(expected, actual, [], boxes)).toBe(1);
    setPixel(2, 10);
    expect(glyphClipPixelCount(expected, actual, [{ x: 7, y: 10, selector: '#field' }, { x: 2, y: 10, selector: '#field' }], boxes)).toBe(1);
    const fractional = { '#field': { ...boxes['#field'], right: 12.5 } };
    setPixel(12, 10);
    expect(glyphClipPixelCount(expected, actual, [{ x: 7, y: 10, selector: '#field' }, { x: 12, y: 10, selector: '#field' }], fractional)).toBe(1);
});
