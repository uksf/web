import { expect, test } from '@playwright/test';
import { acceptedClass, classesForBoard } from './accepted-differences';

const pixel = { x: 10, y: 10 };
const fade = [{ left: 0, top: 0, right: 20, bottom: 20 }];

test('a fractional tab fade includes only the pixels it touches', () => {
    const boxes = [{ left: 313.078125, top: 120.796875, right: 369.078125, bottom: 161.796875 }];
    const classify = (x: number, y: number) => acceptedClass('Mobile-92-Phone-Servers', Array(9).fill({ x, y }), [], boxes);
    expect(classify(313, 121)).toBe('tab-fade');
    expect(classify(312, 121)).toBeUndefined();
    expect(classify(313, 162)).toBeUndefined();
});

test('acceptance is limited to the stated difference and board', () => {
    expect(acceptedClass('Unregistered-1', [], ['1: unmatched element'])).toBeUndefined();
    expect(acceptedClass('Mobile-82-Phone-Workshop', [pixel], ['1: unmatched element'], fade)).toBeUndefined();
    expect(acceptedClass('Unregistered-1', Array(9).fill(pixel), [])).toBeUndefined();
    expect(acceptedClass('Unregistered-1', [pixel], [])).toBe('glyph-edge');
    expect(acceptedClass('Mobile-82-Phone-Workshop', Array(9).fill(pixel), [], fade)).toBe('tab-fade');
    expect(acceptedClass('Mobile-82-Phone-Workshop', Array(9).fill({ x: 21, y: 10 }), [], fade)).toBeUndefined();
    expect(classesForBoard('Mobile-96-Phone')).toEqual(['tab-fade', 'real-input-text']);
    expect(classesForBoard('Mobile-960-Phone')).toEqual([]);
    const scope = { paths: ['3/1'], boxes: fade };
    expect(acceptedClass('Ops-10-New-intel', Array(9).fill(pixel), ['3/1/0: unmatched element'], [], { 'rich-text-editor': scope })).toBe('rich-text-editor');
    expect(acceptedClass('Ops-10-New-intel', Array(9).fill(pixel), ['3/2: unmatched element'], [], { 'rich-text-editor': scope })).toBeUndefined();
    expect(acceptedClass('Ops-10-New-intel', Array(9).fill({ x: 21, y: 10 }), [], [], { 'rich-text-editor': scope })).toBeUndefined();
    expect(acceptedClass('Admin-23-Resources', [], ['3/1/0: unmatched element'], [], { 'chart-internals': scope })).toBe('chart-internals');
    expect(acceptedClass('Admin-23-Resources', [], ['3/1 color: red != blue'], [], { 'chart-internals': scope })).toBe('chart-internals');
    expect(acceptedClass('Admin-23-Resources', [pixel], ['3/1 color: red != blue'], [], { 'chart-internals': scope })).toBeUndefined();
    expect(acceptedClass('Apply-12-Communications-loading', [], ['3/1: unmatched element identity DIV.spin != DIV.state-spin'], [], { 'invisible-structure': scope })).toBe('invisible-structure');
    expect(acceptedClass('Apply-12-Communications-loading', [pixel], ['3/1: unmatched element'], [], { 'invisible-structure': scope })).toBeUndefined();
    expect(acceptedClass('Cmd-13-Request', Array(9).fill(pixel), [], [], { 'real-input-text': scope })).toBe('real-input-text');
    expect(acceptedClass('Cmd-13-Request', Array(9).fill(pixel), ['3/1: unmatched element identity SPAN != INPUT'], [], { 'real-input-text': scope })).toBe('real-input-text');
    expect(acceptedClass('Cmd-13-Request', Array(9).fill(pixel), ['3/1/0: unmatched element'], [], { 'real-input-text': scope })).toBe('real-input-text');
    expect(acceptedClass('Cmd-13-Request', Array(9).fill(pixel), ['3/1/0 color: red != blue'], [], { 'real-input-text': scope })).toBeUndefined();
    expect(acceptedClass('Cmd-13-Request', Array(9).fill(pixel), ['3/1 color: red != blue'], [], { 'real-input-text': scope })).toBeUndefined();
    expect(acceptedClass('Cmd-13-Request', Array(9).fill(pixel), ['3/2: unmatched element identity SPAN != INPUT'], [], { 'real-input-text': scope })).toBeUndefined();
    expect(acceptedClass('Cmd-26-Update-training', Array(9).fill(pixel), ['3/1 opacity: 0.5 != 1'], [], { 'board-wrong': scope })).toBe('board-wrong');
    expect(acceptedClass('Cmd-26-Update-training', Array(9).fill(pixel), ['3/2 opacity: 0.5 != 1'], [], { 'board-wrong': scope })).toBeUndefined();
    expect(acceptedClass('Cmd-26-Update-training', Array(9).fill({ x: 21, y: 10 }), [], [], { 'board-wrong': scope })).toBeUndefined();
});
