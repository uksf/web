import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

const app = join(import.meta.dirname, '../../src/app');
const pageText = />\s*([^<>{}=;]+?)\s*</g;
const literals = [/'([A-Z][^'\n]*)'/g, /`([A-Z][^`\n]*)`/g];

export function singleSentencesWithPeriod(source: string): string[] {
    const found = [pageText, ...literals].flatMap(pattern => [...source.matchAll(pattern)].map(match => match[1]));
    return found.filter(text => /[a-z0-9)}]\.$/.test(text) && text.includes(' ') && !/[.!?]\s+\S/.test(text));
}

test('the check finds one sentence with a full stop and accepts two sentences', () => {
    expect(singleSentencesWithPeriod('<p>Runs did not load.</p>')).toEqual(['Runs did not load.']);
    expect(singleSentencesWithPeriod("const text = ['Our wing helps.', 'Be mature. Work hard.'];")).toEqual(['Our wing helps.']);
    expect(singleSentencesWithPeriod('<p>Runs did not load</p><p>Be mature. Work hard.</p>')).toEqual([]);
});

test('single-sentence copy in the app has no full stop', () => {
    const files = readdirSync(app, { recursive: true, encoding: 'utf8' }).filter(name => /\.tsx?$/.test(name));
    expect(files.length).toBeGreaterThan(100);
    expect(files.flatMap(name => singleSentencesWithPeriod(readFileSync(join(app, name), 'utf8')).map(text => `${name}: ${text}`))).toEqual([]);
});
