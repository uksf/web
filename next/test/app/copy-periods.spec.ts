import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import ts from '../../../node_modules/typescript/lib/typescript.js';

const source = join(import.meta.dirname, '../../src');
const inline = new Set(['a', 'b', 'em', 'i', 'span', 'strong']);
const value = 'value';

function jsxRuns(children: readonly ts.JsxChild[]): string[] {
    const runs = [''];
    const add = (text: string) => { runs[runs.length - 1] += text; };
    for (const child of children) {
        if (ts.isJsxText(child)) add(child.text.replace(/\s+/g, ' '));
        else if (ts.isJsxExpression(child)) { if (child.expression) add(value); }
        else if (ts.isJsxElement(child) && inline.has(child.openingElement.tagName.getText())) {
            const [first, ...rest] = jsxRuns(child.children);
            add(first);
            runs.push(...rest);
        } else runs.push('');
    }
    return runs;
}

export function singleSentencesWithPeriod(code: string): string[] {
    const found: string[] = [];
    const visit = (node: ts.Node) => {
        if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
        if (ts.isJsxElement(node) || ts.isJsxFragment(node)) found.push(...jsxRuns(node.children));
        else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) found.push(node.text);
        else if (ts.isTemplateExpression(node)) found.push(node.head.text + node.templateSpans.map(span => value + span.literal.text).join(''));
        ts.forEachChild(node, visit);
    };
    visit(ts.createSourceFile('copy.tsx', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
    return [...new Set(found.map(text => text.trim()))].filter(text => text !== `${value}.` && /^[A-Zv].*[\w)}"'%]\.$/s.test(text) && !/[.!?]\s+\S/.test(text));
}

for (const [name, code, expected] of [
    ['JSX text', '<p>Runs did not load.</p>', ['Runs did not load.']],
    ['a string', 'const a = \'Our wing helps.\';', ['Our wing helps.']],
    ['a double-quoted string', 'const a = "Our wing helps.";', ['Our wing helps.']],
    ['one word', 'const a = \'Saved.\';', ['Saved.']],
    ['a final acronym', '<p>Join the SFSG.</p>', ['Join the SFSG.']],
    ['a value inside JSX', '<p>{name} did not load: <span>{error}</span>. <button>Retry</button></p>', ['value did not load: value.']],
    ['a template that starts with a value', 'const a = `${name} was stopped.`;', ['value was stopped.']],
    ['two sentences', '<p>Be mature. Work hard.</p>', []],
    ['a question and an answer', 'const a = \'Ready? Then start.\';', []],
    ['no full stop', '<p>Runs did not load</p>', []],
    ['a number format', 'const a = `${index}.`;', []],
    ['a web address', 'const a = \'https://uk-sf.co.uk/\';', []]
] as const) test(`the copy check reads ${name}`, () => {
    expect(singleSentencesWithPeriod(code)).toEqual(expected);
});

test('single-sentence copy in the app has no full stop', () => {
    const files = ['app', 'ui'].flatMap(folder => readdirSync(join(source, folder), { recursive: true, encoding: 'utf8' }).filter(name => /\.tsx?$/.test(name)).map(name => join(folder, name)));
    expect(files.length).toBeGreaterThan(250);
    expect(files.flatMap(name => singleSentencesWithPeriod(readFileSync(join(source, name), 'utf8')).map(text => `${name}: ${text}`))).toEqual([]);
});
