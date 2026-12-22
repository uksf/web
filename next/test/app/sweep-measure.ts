export type ControlFinding = { invariant: 'size' | 'clip' | 'glyph'; selector: string; value: number; detail: string };

export function controlProblems(): ControlFinding[] {
    const minimumHeight = 24;
    const rows = '[role="row"], [role="option"], tr, li:has(> a, > button), .prow, .p1hr, .r7r, .erow, .pqr > button, .cl, .lr, .hsx, [data-testid="file-row"]';
    const textInputs = 'input:not([type]), input[type="text"], input[type="password"], input[type="email"], input[type="search"], input[type="number"], input[type="tel"], input[type="url"], input[type="date"], input[type="time"], input[type="datetime-local"], select, textarea';
    const buttons = 'button, input[type="button"], input[type="submit"], input[type="reset"]';
    const style = (element: Element) => getComputedStyle(element);
    const generated = (value: string) => value.startsWith('_r_');
    const iconFont = (element: Element) => /material/i.test(style(element).fontFamily);
    const selectorOf = (element: Element) => {
        const first = String(element.className).split(/\s+/).find(Boolean);
        return first ? `${element.tagName.toLowerCase()}.${first}` : element.tagName.toLowerCase();
    };
    const textOf = (element: Element) => (element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 80);
    const labelOf = (element: Element) => {
        const labels = 'labels' in element && element.labels instanceof NodeList ? [...element.labels].map(label => (label.textContent ?? '').trim()).join(' ') : '';
        const raw = element.getAttribute('aria-label') || labels || element.getAttribute('name') || element.getAttribute('placeholder') || '';
        return generated(raw) ? '' : raw;
    };
    const recordOf = (element: Element) => {
        const own = textOf(element);
        for (let current = element.parentElement; current && current.id !== 'main'; current = current.parentElement) {
            const selector = selectorOf(current);
            const repeated = [...current.parentElement?.children ?? []].some(sibling => sibling !== current && selectorOf(sibling) === selector);
            const text = textOf(current);
            if (repeated && text && text !== own) return text;
        }
        return '';
    };
    const describe = (element: Element) => {
        const type = element instanceof HTMLInputElement ? `[type=${element.type}]` : '';
        const id = element.id && !generated(element.id) ? `#${element.id}` : '';
        const label = labelOf(element);
        const text = textOf(element);
        const record = recordOf(element);
        return `${selectorOf(element)}${id}${type}${label ? `[${label}]` : ''}${text ? ` "${text}"` : ''}${record ? ` in "${record}"` : ''}`;
    };
    const hiddenByDesign = (element: Element) => element.classList.contains('vh') || element.classList.contains('sr-only') || element.classList.contains('app-honeypot') || style(element).clipPath === 'inset(50%)';
    const visible = (element: Element) => {
        if (hiddenByDesign(element)) return false;
        if (element.closest('[aria-hidden="true"], [hidden], [inert]')) return false;
        const computed = style(element);
        return computed.display !== 'none' && computed.visibility !== 'hidden';
    };
    const textNodes = (element: Element) => {
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        const found: Text[] = [];
        for (let node = walker.nextNode(); node; node = walker.nextNode()) if ((node.textContent ?? '').trim() && node.parentElement) found.push(node as Text);
        return found;
    };
    const iconOnly = (element: Element) => textNodes(element).every(node => iconFont(node.parentElement!));
    const textOverflow = (control: Element, node: Text) => {
        const range = document.createRange();
        range.selectNodeContents(node);
        const text = range.getBoundingClientRect();
        const size = parseFloat(style(node.parentElement!).fontSize);
        const gridPadding = iconFont(node.parentElement!) ? size / 12 : 0;
        const ink = { left: text.left + gridPadding, right: text.right - gridPadding, top: text.top + (text.height - size) / 2 + gridPadding, bottom: text.top + (text.height + size) / 2 - gridPadding };
        let worst = 0;
        for (let current: Element | null = node.parentElement; current; current = current === control ? null : current.parentElement) {
            const computed = style(current);
            if (computed.overflowX === 'visible' && computed.overflowY === 'visible') continue;
            if (computed.textOverflow === 'ellipsis' || computed.webkitLineClamp !== 'none') continue;
            const box = current.getBoundingClientRect();
            const inner = { left: box.left + parseFloat(computed.borderLeftWidth), right: box.right - parseFloat(computed.borderRightWidth), top: box.top + parseFloat(computed.borderTopWidth), bottom: box.bottom - parseFloat(computed.borderBottomWidth) };
            worst = Math.max(worst, inner.left - ink.left, ink.right - inner.right, inner.top - ink.top, ink.bottom - inner.bottom);
        }
        return Math.round(worst);
    };
    const boxClip = (control: Element, node: Element) => {
        const ink = node.getBoundingClientRect();
        let worst = 0;
        for (let current: Element | null = node; current; current = current === control ? null : current.parentElement) {
            const computed = style(current);
            if (computed.overflowX === 'visible' && computed.overflowY === 'visible') continue;
            if (computed.textOverflow === 'ellipsis' || computed.webkitLineClamp !== 'none') continue;
            const box = current.getBoundingClientRect();
            const inner = { left: box.left + parseFloat(computed.borderLeftWidth), right: box.right - parseFloat(computed.borderRightWidth), top: box.top + parseFloat(computed.borderTopWidth), bottom: box.bottom - parseFloat(computed.borderBottomWidth) };
            worst = Math.max(worst, inner.left - ink.left, ink.right - inner.right, inner.top - ink.top, ink.bottom - inner.bottom);
        }
        return Math.round(Math.max(0, worst));
    };
    const problems: ControlFinding[] = [];
    const add = (invariant: ControlFinding['invariant'], element: Element, value: number, measured: string) => problems.push({ invariant, selector: selectorOf(element), value, detail: `${describe(element)} ${measured}` });
    const controls = [...document.querySelectorAll('input, select, textarea, button')].filter(visible);
    const sized = new Set([...document.querySelectorAll(`${textInputs}, ${rows}`), ...[...document.querySelectorAll(buttons)].filter(button => !iconOnly(button))]);
    for (const element of new Set([...controls, ...[...document.querySelectorAll(rows)].filter(visible)])) {
        const box = element.getBoundingClientRect();
        const width = Math.round(box.width);
        const height = Math.round(box.height);
        if (box.width < 1 || box.height < 1 || (sized.has(element) && box.height < minimumHeight)) add('size', element, height, `is ${width}x${height}`);
    }
    for (const element of controls) {
        if (!(element instanceof HTMLElement)) continue;
        if (element.matches(buttons)) {
            const glyphs = iconOnly(element) ? [...element.querySelectorAll('svg')] : [];
            const clipped = Math.max(0, ...textNodes(element).map(node => textOverflow(element, node)), ...glyphs.map(node => boxClip(element, node)));
            if (clipped > 0) add(iconOnly(element) ? 'glyph' : 'clip', element, clipped, `clips its ${iconOnly(element) ? 'icon' : 'text'} by ${clipped}px`);
            continue;
        }
        if (element instanceof HTMLTextAreaElement) continue;
        if (element.scrollHeight > element.clientHeight + 2) add('clip', element, element.scrollHeight - element.clientHeight, `clips text vertically ${element.scrollHeight} in ${element.clientHeight}`);
        if (element.scrollWidth > element.clientWidth + 2) add('clip', element, element.scrollWidth - element.clientWidth, `clips text horizontally ${element.scrollWidth} in ${element.clientWidth}`);
    }
    return problems;
}
