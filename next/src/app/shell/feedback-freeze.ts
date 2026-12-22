const focusTypes = ['blur', 'focusout', 'focus', 'focusin'] as const;
const pointerTypes = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click'] as const;

function resetSideScroll(): () => void {
    const scrolled = new Map<Element, { left: number; top: number }>();
    for (const secret of document.querySelectorAll('[data-feedback-secret]')) {
        for (let node = secret.parentElement; node !== null && !scrolled.has(node); node = node.parentElement) scrolled.set(node, { left: node.scrollLeft, top: node.scrollTop });
    }
    for (const [node, { left }] of scrolled) if (left) node.scrollLeft = 0;
    return () => {
        for (const [node, { left, top }] of scrolled) if (left || top) node.scrollTo({ left, top, behavior: 'instant' });
    };
}

export function freezePage(overlay: HTMLElement, onEscape: () => void): () => void {
    const focused = document.activeElement;
    const keepPageFocus = (event: Event) => event.stopPropagation();
    for (const type of focusTypes) window.addEventListener(type, keepPageFocus, true);
    const restoreScroll = resetSideScroll();
    document.documentElement.setAttribute('data-feedback-capturing', '');
    const frozen: Element[] = [];
    const shells = document.querySelectorAll('[data-testid="shell"]');
    for (const child of [...document.body.children, ...shells]) {
        if (child === overlay || overlay.contains(child) || child.contains(overlay) || child.hasAttribute('inert')) continue;
        child.setAttribute('inert', '');
        child.setAttribute('data-feedback-frozen', '');
        frozen.push(child);
    }
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    const block = (event: Event) => {
        const inside = event.target instanceof Node && overlay.contains(event.target);
        if (event.type === 'keydown' && (event as KeyboardEvent).key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            onEscape();
            return;
        }
        if (event.type === 'wheel' && !(event.target instanceof HTMLTextAreaElement)) event.preventDefault();
        if (inside) return;
        event.preventDefault();
        event.stopPropagation();
    };
    const keepFromPage = (event: Event) => {
        if (event.composedPath().includes(overlay)) event.stopPropagation();
    };
    for (const type of pointerTypes) document.body.addEventListener(type, keepFromPage);
    const types = ['keydown', 'keyup', 'keypress', 'pointerdown', 'pointerup', 'click', 'wheel'] as const;
    for (const type of types) window.addEventListener(type, block, true);
    return () => {
        for (const type of types) window.removeEventListener(type, block, true);
        for (const type of pointerTypes) document.body.removeEventListener(type, keepFromPage);
        document.documentElement.style.overflow = overflow;
        for (const child of frozen) {
            child.removeAttribute('inert');
            child.removeAttribute('data-feedback-frozen');
        }
        document.documentElement.removeAttribute('data-feedback-capturing');
        restoreScroll();
        if (focused instanceof HTMLElement && focused !== document.body) focused.focus({ preventScroll: true });
        for (const type of focusTypes) window.removeEventListener(type, keepPageFocus, true);
    };
}

export function trapFocus(overlay: HTMLElement, event: { key: string; shiftKey: boolean; preventDefault: () => void }) {
    if (event.key !== 'Tab') return;
    const nodes = [...overlay.querySelectorAll<HTMLElement>('button, textarea, input, a[href]')].filter(node => !node.hasAttribute('disabled'));
    if (nodes.length === 0) {
        event.preventDefault();
        return;
    }
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !overlay.contains(active))) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && (active === last || !overlay.contains(active))) {
        event.preventDefault();
        first.focus();
    }
}
