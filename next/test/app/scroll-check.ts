export function checkScroll(): string[] {
    const tolerance = 2;
    const style = (element: Element) => getComputedStyle(element);
    const shown = (element: Element) => {
        const computed = style(element);
        if (computed.display === 'none' || computed.visibility === 'hidden') return false;
        const box = element.getBoundingClientRect();
        return box.width > 1 && box.height > 1;
    };
    const paddingBox = (element: Element) => {
        const box = element.getBoundingClientRect();
        const computed = style(element);
        return {
            top: box.top + (parseFloat(computed.borderTopWidth) || 0),
            right: box.right - (parseFloat(computed.borderRightWidth) || 0),
            bottom: box.bottom - (parseFloat(computed.borderBottomWidth) || 0),
            left: box.left + (parseFloat(computed.borderLeftWidth) || 0)
        };
    };
    const insideY = (box: DOMRect, frame: { top: number; bottom: number }) => box.top >= frame.top - tolerance && box.bottom <= frame.bottom + tolerance;
    const nameOf = (element: Element) => {
        if (element.id) return `#${element.id}`;
        const classes = String(element.className).split(/\s+/).filter(Boolean).slice(0, 3);
        return classes.length ? `${element.tagName.toLowerCase()}.${classes.join('.')}` : element.tagName.toLowerCase();
    };
    const horizontalStrip = (element: Element) => {
        const children = [...element.children].filter(shown);
        if (children.length < 2) return false;
        const tops = children.map(child => child.getBoundingClientRect().top);
        return Math.max(...tops) - Math.min(...tops) < 8;
    };
    const listsIn = (root: Element) => {
        const found: Element[] = [];
        root.querySelectorAll('ul, ol, tbody, [role="list"], [role="rowgroup"]').forEach(element => {
            if (element.children.length > 0 && shown(element)) found.push(element);
        });
        root.querySelectorAll('*').forEach(element => {
            if (found.includes(element) || horizontalStrip(element)) return;
            const children = [...element.children].filter(shown);
            if (children.length < 2) return;
            const key = (child: Element) => `${child.tagName}|${child.className}`;
            const first = key(children[0]);
            const same = children.filter(child => key(child) === first).length;
            if (same >= 2 && same >= children.length - 1) found.push(element);
        });
        return found.filter(element => !found.some(other => other !== element && element.contains(other)) && !horizontalStrip(element));
    };
    const grow = (list: Element) => {
        const template = [...list.children].filter(shown).at(-1);
        const before = list.scrollHeight;
        const added: HTMLElement[] = [];
        for (let index = 0; index < 28; index += 1) {
            const row = template ? template.cloneNode(true) as HTMLElement : document.createElement('div');
            row.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
            row.removeAttribute('id');
            row.setAttribute('data-scroll-probe', 'row');
            row.style.minHeight = '40px';
            row.style.flex = 'none';
            if (!template) {
                row.textContent = `Scroll probe ${index + 1}`;
                row.style.display = 'block';
                row.style.height = '48px';
            }
            list.appendChild(row);
            added.push(row);
        }
        if (list.scrollHeight <= before + 20) {
            added.forEach(row => row.remove());
            return [];
        }
        return added;
    };
    const probeBlock = (label: string) => {
        const block = document.createElement('div');
        block.setAttribute('data-scroll-probe', label);
        block.style.display = 'flex';
        block.style.flexDirection = 'column';
        for (let index = 0; index < 24; index += 1) {
            const row = document.createElement('div');
            row.textContent = `${label} ${index + 1}`;
            row.style.height = '48px';
            row.style.flex = 'none';
            row.setAttribute('data-scroll-probe', label);
            block.appendChild(row);
        }
        return block;
    };
    const pageProbes = (main: HTMLElement) => {
        const probes: HTMLElement[] = [];
        const inner = main.firstElementChild;
        if (inner instanceof HTMLElement) {
            const block = probeBlock('page');
            inner.appendChild(block);
            probes.push(block.lastElementChild as HTMLElement);
        }
        const end = probeBlock('page');
        main.appendChild(end);
        probes.push(end.lastElementChild as HTMLElement);
        return probes;
    };
    const viewFrame = () => {
        const tab = document.querySelector('[data-testid="tab-bar"]');
        return { top: 0, right: window.innerWidth, bottom: tab ? tab.getBoundingClientRect().top : window.innerHeight, left: 0 };
    };
    const scrollBox = (element: Element) => {
        for (let node = element.parentElement; node; node = node.parentElement) {
            const overflow = style(node).overflowY;
            if ((overflow === 'auto' || overflow === 'scroll') && node.scrollHeight > node.clientHeight + 2) return node;
        }
        return null;
    };
    const reveal = (element: HTMLElement) => {
        element.scrollIntoView({ block: 'end', inline: 'nearest' });
        const limit = viewFrame().bottom;
        const box = element.getBoundingClientRect();
        if (box.bottom <= limit + tolerance) return;
        const delta = box.bottom - limit + 4;
        for (let node: Element | null = element.parentElement; node; node = node.parentElement) {
            if (node.scrollHeight > node.clientHeight + 2) node.scrollTop += delta;
        }
        if (document.scrollingElement) document.scrollingElement.scrollTop += delta;
    };
    const clippedBy = (element: HTMLElement) => {
        const box = element.getBoundingClientRect();
        const clippers: string[] = [];
        for (let node = element.parentElement; node && node !== document.documentElement; node = node.parentElement) {
            const overflow = style(node).overflowY;
            if (overflow !== 'hidden' && overflow !== 'clip') continue;
            const frame = paddingBox(node);
            if (frame.bottom - frame.top < 1) continue;
            if (box.bottom > frame.bottom + tolerance || box.top < frame.top - tolerance) clippers.push(`${nameOf(node)} overflow-y:${overflow} cuts ${Math.round(box.bottom)} at ${Math.round(frame.bottom)}`);
        }
        return clippers;
    };
    const placement = (element: HTMLElement) => {
        const box = element.getBoundingClientRect();
        if (box.height < 1) return [`${nameOf(element)} has no box after scroll`];
        const frame = viewFrame();
        const scroller = scrollBox(element);
        if (scroller) {
            const port = scroller.getBoundingClientRect();
            const seen = { top: Math.max(port.top, frame.top), right: Math.min(port.right, frame.right), bottom: Math.min(port.bottom, frame.bottom), left: Math.max(port.left, frame.left) };
            if (insideY(box, { top: port.top, bottom: port.bottom }) && box.bottom <= seen.bottom + tolerance && box.top >= seen.top - tolerance) return [];
            return [`${nameOf(element)} is outside its scroll box ${nameOf(scroller)} (${Math.round(box.top)}-${Math.round(box.bottom)} vs ${Math.round(port.top)}-${Math.round(port.bottom)})`];
        }
        if (insideY(box, frame)) return [];
        return [`${nameOf(element)} is outside the viewport (${Math.round(box.top)}-${Math.round(box.bottom)}, limit ${Math.round(frame.bottom)}, scroll ${Math.round(document.scrollingElement?.scrollTop ?? 0)})`];
    };
    const main = document.getElementById('main');
    if (!main) return ['#main is missing'];
    const chain = (element: Element) => {
        const names: string[] = [];
        for (let node: Element | null = element; node && node !== document.body && names.length < 6; node = node.parentElement) {
            const overflow = style(node).overflowY;
            names.push(`${nameOf(node)}${overflow === 'visible' ? '' : `:${overflow}`}`);
        }
        return names.join(' < ');
    };
    const probes = [...listsIn(main).flatMap(list => grow(list).slice(-1)), ...pageProbes(main)];
    const problems: string[] = [];
    for (const probe of probes) {
        reveal(probe);
        const label = probe.getAttribute('data-scroll-probe') === 'page' ? 'page end' : `list ${nameOf(probe.parentElement ?? probe)}`;
        const issues = [...placement(probe), ...clippedBy(probe)];
        if (issues.length) problems.push(`${label} [${chain(probe)}]: ${issues.join('; ')}`);
    }
    return problems;
}
