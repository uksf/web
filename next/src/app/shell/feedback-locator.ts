import { clipText, redact, redactPaths, secretNode } from './feedback-redact';

export type Box = { x: number; y: number; width: number; height: number };

export type CaptureLocator = {
    role: string | null;
    name: string | null;
    testId: string | null;
    cssPath: string;
    text: string;
};

export type CapturePin = {
    id: string;
    n: number;
    kind: 'element' | 'area';
    comment: string;
    viewportBox: Box;
    pageBox: Box;
    locator: CaptureLocator | null;
};

function implicitRole(tag: string): string | null {
    if (tag === 'a') return 'link';
    if (tag === 'button') return 'button';
    if (tag === 'h1' || tag === 'h2' || tag === 'h3') return 'heading';
    if (tag === 'input' || tag === 'textarea') return 'textbox';
    if (tag === 'select') return 'combobox';
    return null;
}

function clip(value: string | null, max: number): string | null {
    if (value === null) return null;
    const text = value.replace(/\s+/g, ' ').trim();
    if (text === '') return null;
    return clipText(redact(text), max);
}

function publicText(node: Node): string {
    if (node instanceof Text) return node.data;
    if (node instanceof Element && secretNode(node)) return '';
    return [...node.childNodes].map(publicText).join('');
}

function textOf(el: Element): string {
    return publicText(el).replace(/\s+/g, ' ').trim();
}

export function boxOf(rect: DOMRect): Box {
    return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
}

export function pageBoxOf(rect: DOMRect): Box {
    return { x: rect.left + window.scrollX, y: rect.top + window.scrollY, width: rect.width, height: rect.height };
}

function siblingIndex(el: Element): number {
    const parent = el.parentElement;
    if (parent === null) return 1;
    let index = 1;
    for (const child of parent.children) {
        if (child.tagName !== el.tagName) continue;
        if (child === el) return index;
        index += 1;
    }
    return 1;
}

function cssPath(el: Element): string {
    const parts: string[] = [];
    let node: Element | null = el;
    while (node !== null && node !== document.body && parts.length < 8) {
        const testId = node.getAttribute('data-testid');
        if (testId !== null && testId !== '') {
            parts.unshift(`[data-testid="${testId.replace(/"/g, '')}"]`);
            break;
        }
        if (node.id !== '') {
            parts.unshift(`#${CSS.escape(node.id)}`);
            break;
        }
        parts.unshift(`${node.tagName.toLowerCase()}:nth-of-type(${siblingIndex(node)})`);
        node = node.parentElement;
    }
    const path = parts.join(' > ');
    return clipText(redactPaths(path === '' ? el.tagName.toLowerCase() : path), 500);
}

export function locatorOf(el: Element): CaptureLocator {
    const tag = el.tagName.toLowerCase();
    const role = el.getAttribute('role') ?? implicitRole(tag);
    const labelled = role === 'button' || role === 'link' || role === 'heading' ? textOf(el) : null;
    return {
        role,
        name: secretNode(el) ? null : clip(el.getAttribute('aria-label') ?? labelled, 200),
        testId: clip(nearestTestId(el), 120),
        cssPath: cssPath(el),
        text: clipText(redact(textOf(el)), 200)
    };
}

function nearestTestId(el: Element): string | null {
    let node: Element | null = el;
    while (node !== null) {
        const testId = node.getAttribute('data-testid');
        if (testId) return testId;
        node = node.parentElement;
    }
    return null;
}

export function targetUnder(x: number, y: number, overlay: HTMLElement): Element | null {
    const frozen = [...document.querySelectorAll('[data-feedback-frozen]')];
    for (const node of frozen) node.removeAttribute('inert');
    let targets: Element[];
    try {
        targets = document.elementsFromPoint(x, y);
    } finally {
        for (const node of frozen) node.setAttribute('inert', '');
    }
    for (const node of targets) {
        if (node === overlay || overlay.contains(node) || node.closest('[data-feedback-capture]') || node === document.body || node === document.documentElement) continue;
        const rect = node.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2) continue;
        return node;
    }
    return null;
}
