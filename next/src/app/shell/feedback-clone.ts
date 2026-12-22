import { secretNode } from './feedback-redact';

const mask = '••••••••';

function inShot(node: Node): boolean {
    if (node instanceof HTMLIFrameElement) return node.contentDocument === null;
    return !(node instanceof Element && node.matches('[data-feedback-capture], .feedback-trigger'));
}

function keepAutoMargins(live: HTMLElement, clone: HTMLElement) {
    const computed = live.computedStyleMap?.();
    const sides = ['margin-top', 'margin-right', 'margin-bottom', 'margin-left'].filter(side => computed?.get(side)?.toString() === 'auto');
    if (sides.length === 0) return;
    clone.style.removeProperty('margin-block');
    clone.style.removeProperty('margin-inline');
    for (const side of sides) clone.style.setProperty(side, 'auto');
}

function shift(style: CSSStyleDeclaration, live: CSSStyleDeclaration, left: number, top: number) {
    style.left = `${(parseFloat(live.left) || 0) + left}px`;
    style.top = `${(parseFloat(live.top) || 0) + top}px`;
    style.right = 'auto';
    style.bottom = 'auto';
}

function pinSticky(live: HTMLElement, clone: HTMLElement) {
    const stuck = live.getBoundingClientRect();
    const position = live.style.getPropertyValue('position');
    const priority = live.style.getPropertyPriority('position');
    live.style.setProperty('position', 'static', 'important');
    const flow = live.getBoundingClientRect();
    live.style.setProperty('position', position, priority);
    clone.style.position = 'relative';
    clone.style.inset = `${stuck.top - flow.top}px auto auto ${stuck.left - flow.left}px`;
}

function place(live: HTMLElement, clone: HTMLElement) {
    const style = getComputedStyle(live);
    if (style.position === 'sticky') pinSticky(live, clone);
    if (style.position !== 'absolute') return;
    const parent = live.offsetParent;
    if (parent && parent !== document.body && (parent.scrollTop || parent.scrollLeft)) shift(clone.style, style, -parent.scrollLeft, -parent.scrollTop);
}

function keepNestedReferences(clone: HTMLElement) {
    const image = clone.style.backgroundImage;
    if (image.includes('url(%23')) clone.style.backgroundImage = image.replaceAll('url(%23', '%75rl(%23');
}

function scrollItems(clone: HTMLElement, left: number, top: number) {
    for (const item of clone.children) {
        if (!(item instanceof HTMLElement || item instanceof SVGElement) || /absolute|fixed/.test(item.style.position)) continue;
        if ([item.style.marginTop, item.style.marginRight, item.style.marginBottom, item.style.marginLeft].includes('auto')) {
            item.style.translate = `${-left}px ${-top}px`;
            continue;
        }
        const margin = (side: 'marginTop' | 'marginRight' | 'marginBottom' | 'marginLeft') => parseFloat(item.style[side]) || 0;
        item.style.margin = `${margin('marginTop') - top}px ${margin('marginRight') + left}px ${margin('marginBottom') + top}px ${margin('marginLeft') - left}px`;
    }
}

function hideScrollbars(live: HTMLElement, clone: HTMLElement, style: CSSStyleDeclaration) {
    if (!/auto|scroll/.test(style.overflow)) return;
    const gutter = live.offsetWidth - live.clientWidth - parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth);
    clone.style.overflow = 'hidden';
    clone.style.scrollbarGutter = 'auto';
    if (gutter < 1) return;
    clone.style.removeProperty('padding-inline');
    clone.style.paddingRight = `${parseFloat(style.paddingRight) + gutter}px`;
}

function scroll(live: HTMLElement, clone: HTMLElement) {
    const style = getComputedStyle(live);
    hideScrollbars(live, clone, style);
    const { scrollLeft, scrollTop } = live;
    if (!scrollLeft && !scrollTop) return;
    if (/flex|grid/.test(style.display)) {
        scrollItems(clone, scrollLeft, scrollTop);
        return;
    }
    const content = document.createElement('div');
    content.style.margin = `${-scrollTop}px ${scrollLeft}px 0 ${-scrollLeft}px`;
    content.append(...clone.childNodes);
    clone.append(content);
}

function sizeFromMask(live: HTMLElement, clone: HTMLElement) {
    if (getComputedStyle(live).getPropertyValue('field-sizing') !== 'content') return;
    clone.style.removeProperty('inline-size');
    clone.style.setProperty('width', 'auto');
    clone.style.setProperty('field-sizing', 'content');
}

function field(live: HTMLInputElement | HTMLTextAreaElement, clone: HTMLElement) {
    const masked = live.value !== '' && secretNode(live);
    let value = masked ? mask : live.value;
    if (masked) sizeFromMask(live, clone);
    if (!value && live.placeholder) {
        value = live.placeholder;
        clone.style.webkitTextFillColor = getComputedStyle(live, '::placeholder').color;
        clone.setAttribute('type', 'text');
    }
    if (live instanceof HTMLTextAreaElement) {
        clone.textContent = value;
        return;
    }
    clone.setAttribute('value', value);
    clone.toggleAttribute('checked', live.checked);
}

const drawnAsImage = ['CANVAS', 'VIDEO'];

function requireSameNode(live: Element | undefined, clone: Node): asserts live is Element {
    if (live?.nodeName === clone.nodeName || (live && drawnAsImage.includes(live.nodeName) && clone.nodeName === 'IMG')) return;
    throw new Error(`screenshot copy is out of step: the page has ${live?.nodeName ?? 'nothing'} and the copy has ${clone.nodeName}`);
}

export function shotClone(root: Element) {
    const open = [root];
    return {
        filter(node: Node) {
            if (!inShot(node)) return false;
            if (node instanceof Element) open.push(node);
            return true;
        },
        onCloneEachNode(clone: Node) {
            const live = open.pop();
            requireSameNode(live, clone);
            if (!(live instanceof HTMLElement && clone instanceof HTMLElement)) return;
            keepAutoMargins(live, clone);
            place(live, clone);
            keepNestedReferences(clone);
            if (live instanceof HTMLInputElement || live instanceof HTMLTextAreaElement) field(live, clone);
            else if (secretNode(live)) clone.textContent = live.textContent ? mask : '';
            else scroll(live, clone);
        }
    };
}
