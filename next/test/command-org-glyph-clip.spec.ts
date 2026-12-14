import { expect, test } from '@playwright/test';
import { PNG } from 'pngjs';
import { pixelCount, type GlyphClipBounds } from './gate-utils';

test('formControl glyph clip allows only listed pixels near the text content', () => {
    const expected = new PNG({ width: 20, height: 20 });
    const actual = new PNG({ width: 20, height: 20 });
    const clip: GlyphClipBounds = { pixels: [[5, 10]], left: 6, right: 14, top: 5, bottom: 15, lineTop: 8, lineBottom: 13 };
    actual.data[(10 * 20 + 5) * 4] = 255;
    expect(pixelCount(expected, actual, [clip])).toBe(0);
    expect(pixelCount(expected, actual, [{ ...clip, pixels: [] }])).toBe(1);
    expect(pixelCount(expected, actual, [{ ...clip, left: 10 }])).toBe(1);
    expect(pixelCount(expected, actual, [{ ...clip, lineTop: 11 }])).toBe(1);
});
