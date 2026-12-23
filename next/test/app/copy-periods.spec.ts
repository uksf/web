import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { parseAst } from 'vite';

type Node = { type: string; [key: string]: unknown };

const source = join(import.meta.dirname, '../../src');
const blocks = new Set(['article', 'aside', 'br', 'button', 'dd', 'div', 'dl', 'dt', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'header', 'hr', 'input', 'label', 'li', 'main', 'nav', 'ol', 'option', 'p', 'section', 'select', 'table', 'tbody', 'td', 'textarea', 'th', 'thead', 'tr', 'ul']);
const value = 'value';

const isNode = (item: unknown): item is Node => typeof item === 'object' && item !== null && 'type' in item && typeof item.type === 'string';
const nodesIn = (item: unknown): Node[] => (Array.isArray(item) ? item : [item]).filter(isNode);
const textOf = (item: unknown) => typeof item === 'string' ? item : '';

function tagOf(element: Node) {
    const [opening] = nodesIn(element.openingElement);
    return textOf(nodesIn(opening?.name)[0]?.name);
}

function isIcon(element: Node) {
    const [opening] = nodesIn(element.openingElement);
    return tagOf(element) === 'i' && nodesIn(opening?.attributes).some(attribute => nodesIn(attribute.name)[0]?.name === 'className');
}

function templateText(template: Node) {
    return nodesIn(template.quasis).map(({ value: text }) => typeof text === 'object' && text !== null && 'cooked' in text ? textOf(text.cooked) : '').join(value);
}

function expressionText(expression: Node | undefined) {
    if (!expression || expression.type === 'JSXEmptyExpression') return '';
    if (expression.type === 'Literal' && typeof expression.value === 'string') return expression.value;
    return expression.type === 'TemplateLiteral' ? templateText(expression) : value;
}

function runsOf(children: Node[]): string[] {
    const runs = [''];
    const add = (text: string) => { runs[runs.length - 1] += text; };
    for (const child of children) {
        if (child.type === 'JSXText') add(textOf(child.value).replace(/\s+/g, ' '));
        else if (child.type === 'JSXExpressionContainer') add(expressionText(nodesIn(child.expression)[0]));
        else if (blocks.has(tagOf(child))) runs.push('');
        else if (!isIcon(child)) {
            const [first, ...rest] = runsOf(nodesIn(child.children));
            add(first);
            runs.push(...rest);
        }
    }
    return runs;
}

const abbreviationOrKeyPrefix = /^(?:[A-Za-z]{1,3}|[a-z]+)\.$/;
const isSingleSentenceWithPeriod = (text: string) => text !== `${value}.` && !abbreviationOrKeyPrefix.test(text) && /[A-Za-z]/.test(text) && /[^.\s]\.$/.test(text) && !/[.!?]\s+\S/.test(text);

export function singleSentencesWithPeriod(code: string, lang: 'ts' | 'tsx' = 'tsx'): string[] {
    const found: string[] = [];
    const visit = (node: Node, insideRun: boolean) => {
        if (node.type === 'ImportDeclaration' || node.type === 'JSXText') return;
        const jsx = node.type === 'JSXElement' || node.type === 'JSXFragment';
        if (jsx && (!insideRun || blocks.has(tagOf(node)))) found.push(...runsOf(nodesIn(node.children)));
        if (!insideRun && node.type === 'Literal') found.push(textOf(node.value));
        if (!insideRun && node.type === 'TemplateLiteral') found.push(templateText(node));
        for (const [key, item] of Object.entries(node)) {
            for (const child of nodesIn(item)) visit(child, (jsx && key === 'children') || (insideRun && node.type === 'JSXExpressionContainer' && ['Literal', 'TemplateLiteral'].includes(child.type)));
        }
    };
    visit(parseAst(code, { lang }) as unknown as Node, false);
    return [...new Set(found.map(text => text.trim()))].filter(isSingleSentenceWithPeriod);
}

for (const [name, code, expected] of [
    ['JSX text', '<p>Runs did not load.</p>', ['Runs did not load.']],
    ['a string', 'const a = \'Our wing helps.\';', ['Our wing helps.']],
    ['a double-quoted string', 'const a = "Our wing helps.";', ['Our wing helps.']],
    ['one word', 'const a = \'Saved.\';', ['Saved.']],
    ['a lowercase start', 'const a = \'saved to disk.\';', ['saved to disk.']],
    ['a final acronym', '<p>Join the SFSG.</p>', ['Join the SFSG.']],
    ['text after an icon', '<span><i className="mi">lock</i>Server control has been disabled.</span>', ['Server control has been disabled.']],
    ['a button after an icon', '<button><i className="mi">add</i>Add a server.</button>', ['Add a server.']],
    ['a link inside a sentence', '<p>See the <Link to="/x">guide</Link>.</p>', ['See the guide.']],
    ['a small tag inside a sentence', '<p>Loading <small>the list</small> now.</p>', ['Loading the list now.']],
    ['a code tag at the end', '<p>Ends with a tag <code>x</code>.</p>', ['Ends with a tag x.']],
    ['a trailing space expression', '<p>The run failed.{\' \'}</p>', ['The run failed.']],
    ['a value inside JSX', '<p>{name} did not load: <span>{error}</span>. <button>Retry</button></p>', ['value did not load: value.']],
    ['a string attribute', '<Page title="It did not load." />', ['It did not load.']],
    ['a string inside a condition', '<p>{ready ? \'It is ready.\' : null}</p>', ['It is ready.']],
    ['a template that starts with a value', 'const a = `${name} was stopped.`;', ['value was stopped.']],
    ['two sentences', '<p>Be mature. Work hard.</p>', []],
    ['two sentences split by a tag', '<p><b>Be mature.</b> Work hard.</p>', []],
    ['a question and an answer', 'const a = \'Ready? Then start.\';', []],
    ['no full stop', '<p>Runs did not load</p>', []],
    ['a rank abbreviation', 'const a = \'Cpl.\';', []],
    ['a key prefix', 'const a = key.startsWith(\'disk.\');', []],
    ['a number format', 'const a = `${index}.`;', []],
    ['a web address', 'const a = \'https://uk-sf.co.uk/\';', []]
] as const) test(`the copy check reads ${name}`, () => {
    expect(singleSentencesWithPeriod(code)).toEqual(expected);
});

test('single-sentence copy in the app has no full stop', () => {
    const files = ['app', 'ui'].flatMap(folder => readdirSync(join(source, folder), { recursive: true, encoding: 'utf8' }).filter(name => /\.tsx?$/.test(name)).map(name => join(folder, name)));
    expect(files.length).toBeGreaterThan(250);
    expect(files.flatMap(name => singleSentencesWithPeriod(readFileSync(join(source, name), 'utf8'), name.endsWith('x') ? 'tsx' : 'ts').map(text => `${name}: ${text}`))).toEqual([]);
});
