import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './tooltips.css';

const controls = 'button, a[href], [role="button"], [role="switch"], label[aria-label]';
const glyphs = '.mi, .i, [aria-hidden="true"], svg, canvas';
const hoverDelay = 350;
const edge = 8;

const popoverSupported = () => typeof HTMLElement.prototype.showPopover === 'function';

export function tooltipText(control: Element): string {
    const name = control.getAttribute('aria-label')?.trim();
    if (!name || control.hasAttribute('title')) return '';
    const copy = control.cloneNode(true) as Element;
    const isGlyph = control.matches(glyphs);
    copy.querySelectorAll(glyphs).forEach(item => item.remove());
    return isGlyph || !copy.textContent?.trim() ? name : '';
}

export function Tooltips() {
    const [tip, setTip] = useState<{ text: string; anchor: DOMRect; dialog: Element | null } | null>(null);
    const box = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let timer = 0;
        let current: Element | null = null;
        const hide = () => { window.clearTimeout(timer); current = null; setTip(null); };
        const show = (control: Element, delay: number) => {
            window.clearTimeout(timer);
            current = control;
            const text = tooltipText(control);
            if (!text) { setTip(null); return; }
            timer = window.setTimeout(() => { if (control.isConnected) setTip({ text, anchor: control.getBoundingClientRect(), dialog: control.closest('dialog[open]') }); }, delay);
        };
        const over = (event: PointerEvent) => {
            if (event.pointerType === 'touch') return;
            const control = event.target instanceof Element ? event.target.closest(controls) : null;
            if (!control) { if (current) hide(); return; }
            if (control !== current) show(control, hoverDelay);
        };
        const focus = (event: FocusEvent) => {
            if (event.target instanceof Element && event.target.matches(controls) && event.target.matches(':focus-visible')) show(event.target, 0);
        };
        const key = (event: KeyboardEvent) => { if (event.key === 'Escape') hide(); };
        document.addEventListener('pointerover', over);
        document.documentElement.addEventListener('pointerleave', hide);
        document.addEventListener('focusin', focus);
        document.addEventListener('focusout', hide);
        document.addEventListener('pointerdown', hide);
        document.addEventListener('keydown', key);
        document.addEventListener('scroll', hide, true);
        return () => {
            hide();
            document.removeEventListener('pointerover', over);
            document.documentElement.removeEventListener('pointerleave', hide);
            document.removeEventListener('focusin', focus);
            document.removeEventListener('focusout', hide);
            document.removeEventListener('pointerdown', hide);
            document.removeEventListener('keydown', key);
            document.removeEventListener('scroll', hide, true);
        };
    }, []);

    useLayoutEffect(() => {
        const node = box.current;
        if (!node || !tip) return;
        if (popoverSupported()) {
            if (node.matches(':popover-open')) node.hidePopover();
            node.showPopover();
        }
        const { width, height } = node.getBoundingClientRect();
        const below = tip.anchor.bottom + edge;
        const left = tip.anchor.left + tip.anchor.width / 2 - width / 2;
        node.style.left = `${Math.max(edge, Math.min(left, window.innerWidth - width - edge))}px`;
        node.style.top = `${below + height + edge > window.innerHeight ? tip.anchor.top - height - edge : below}px`;
    }, [tip]);

    if (!tip) return null;
    if (popoverSupported()) return <div className="app-tooltip" role="tooltip" popover="manual" ref={box}>{tip.text}</div>;
    const plain = <div className="app-tooltip" role="tooltip" ref={box}>{tip.text}</div>;
    return tip.dialog ? createPortal(plain, tip.dialog) : plain;
}
