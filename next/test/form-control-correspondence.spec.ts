import { expect, test } from '@playwright/test';
import { compareElements, type ElementSnapshot } from './gate-utils';

function snapshot(tag: string, selector: string, properties: Record<string, string>): ElementSnapshot {
    return { path: '', tag, classes: ['f'], properties, rect: [0, 0, 100, 40], selectors: [selector] };
}

test('form control correspondence is limited to declared controls and fixed properties', () => {
    const original = snapshot('SPAN', '.original', { 'overflow-x': 'visible', 'overflow-y': 'visible', 'overflow-block': 'visible', 'overflow-inline': 'visible', '-webkit-text-security': 'none', color: 'red' });
    const control = snapshot('INPUT', '.control', { 'overflow-x': 'clip', 'overflow-y': 'clip', 'overflow-block': 'clip', 'overflow-inline': 'clip', '-webkit-text-security': 'disc', color: 'red' });
    const pair = { original: '.original', live: '.control', formControl: true };
    expect(compareElements([original], [control], true, [pair])).toEqual([]);
    expect(compareElements([original], [control], true, [{ ...pair, formControl: false }])).toHaveLength(5);
    expect(compareElements([original], [{ ...control, tag: 'DIV' }], true, [pair])).toHaveLength(5);
    expect(compareElements([original], [{ ...control, properties: { ...control.properties, color: 'blue' } }], true, [pair])).toEqual([' color: red != blue']);
    expect(compareElements([original], [control], false, [pair])).toHaveLength(5);
});
