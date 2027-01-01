const unmeasured = '.gd, .gd *, .mi, .i, textarea, svg, svg *';
const holdsText = (element: Element) => !element.matches(unmeasured) && [...element.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.nodeValue?.trim());

function bar(line: DOMRect, size: number, box: DOMRect, limit: DOMRect): string {
    const left = Math.max(line.left, limit.left) - box.left;
    const width = Math.min(line.right, limit.right) - box.left - left;
    if (width < 1) return '';
    const height = Math.min(size * 0.72, line.height);
    const top = line.top + (line.height - height) / 2 - box.top;
    const radius = Math.min(height / 2, width / 2, 6);
    const arc = `a${radius} ${radius} 0 0 1`;
    return `M${left + radius} ${top}h${width - 2 * radius}${arc} ${radius} ${radius}v${height - 2 * radius}${arc} ${-radius} ${radius}h${2 * radius - width}${arc} ${-radius} ${-radius}v${2 * radius - height}${arc} ${radius} ${-radius}z`;
}

function visibleArea(element: Element): DOMRect {
    const own = getComputedStyle(element).overflowX === 'visible' ? null : element;
    const clipping = own ?? (element.parentElement && getComputedStyle(element.parentElement).overflowX !== 'visible' ? element.parentElement : null);
    return clipping ? clipping.getBoundingClientRect() : new DOMRect(-1e6, -1e6, 2e6, 2e6);
}

function measure(root: HTMLElement): string {
    const box = root.getBoundingClientRect();
    const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let path = '';
    while (texts.nextNode()) {
        const parent = texts.currentNode.parentElement!;
        if (!texts.currentNode.nodeValue?.trim() || parent.matches(unmeasured)) continue;
        range.selectNode(texts.currentNode);
        const size = parseFloat(getComputedStyle(parent).fontSize);
        const limit = visibleArea(parent);
        for (const line of range.getClientRects()) path += bar(line, size, box, limit);
    }
    return path;
}

export function drawBars(root: HTMLElement): () => void {
    const draw = () => {
        const bars = [...root.querySelectorAll<HTMLElement>('*')].filter(holdsText).filter((element, _, all) => !all.some(other => other !== element && other.contains(element)));
        const paths = bars.map(measure);
        bars.forEach((element, index) => {
            element.dataset.bars = '';
            element.style.clipPath = `path("${paths[index] || 'M0 0'}")`;
            resized.observe(element);
        });
    };
    const resized = new ResizeObserver(draw);
    const changed = new MutationObserver(draw);
    draw();
    changed.observe(root, { childList: true, characterData: true, subtree: true });
    document.fonts.addEventListener('loadingdone', draw);
    return () => { resized.disconnect(); changed.disconnect(); document.fonts.removeEventListener('loadingdone', draw); };
}
