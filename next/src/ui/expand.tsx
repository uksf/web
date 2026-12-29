import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

const timing = { duration: 220, easing: 'cubic-bezier(0.2, 0, 0, 1)' };
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function moveHeight(element: HTMLElement, from: number, to: number, options: { fade?: [number, number]; hold?: boolean } = {}) {
    const step = (height: number, opacity?: number) => ({ height: `${height}px`, overflow: 'hidden', ...(opacity === undefined ? {} : { opacity }) });
    const { fade, hold = false } = options;
    return element.animate([step(from, fade?.[0]), step(to, fade?.[1])], { ...timing, fill: hold ? 'forwards' : 'none' });
}

export function Expand({ open, children, className }: { open: boolean; children: ReactNode; className?: string }) {
    const [shown, setShown] = useState(open);
    const box = useRef<HTMLDivElement>(null);
    const settled = useRef(open);
    const height = useRef(0);
    if (open && !shown) setShown(true);
    useLayoutEffect(() => {
        const element = box.current;
        if (!element || settled.current === open) return;
        settled.current = open;
        if (still()) { setShown(open); return; }
        const full = element.scrollHeight;
        const from = height.current || (open ? 0 : full);
        const animation = moveHeight(element, from, open ? full : 0, { fade: [Math.min(1, from / Math.max(1, full)), open ? 1 : 0], hold: !open });
        animation.onfinish = () => { height.current = 0; setShown(open); };
        return () => {
            height.current = animation.playState === 'running' ? element.getBoundingClientRect().height : 0;
            animation.onfinish = null;
            animation.cancel();
        };
    }, [open, shown]);
    if (!shown) return null;
    return <div className={className ? `xp row-box ${className}` : 'xp row-box'} ref={box} inert={!open}>{children}</div>;
}

export function Glide({ open, children, className }: { open: boolean; children: ReactNode; className?: string }) {
    const box = useRef<HTMLDivElement>(null);
    const before = useRef<{ open: boolean; height: number }>(undefined);
    useLayoutEffect(() => {
        const element = box.current;
        if (!element) return;
        const last = before.current;
        const height = element.getBoundingClientRect().height;
        before.current = { open, height };
        if (!last || last.open === open || last.height === height || still()) return;
        const animation = moveHeight(element, last.height, height);
        return () => {
            if (animation.playState === 'running') before.current = { open, height: element.getBoundingClientRect().height };
            animation.cancel();
        };
    }, [open]);
    return <div className={className ? `row-box ${className}` : 'row-box'} ref={box}>{children}</div>;
}

export function Chevron({ open, side = false, className }: { open: boolean; side?: boolean; className?: string }) {
    return <i className={['mi', 'xp-chev', side ? 'sideways' : '', open ? 'open' : '', className ?? ''].filter(Boolean).join(' ')} aria-hidden="true">{side ? 'chevron_right' : 'expand_more'}</i>;
}
