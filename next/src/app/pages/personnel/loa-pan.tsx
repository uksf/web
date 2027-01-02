import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import type { Day } from './loa-dates';
import type { PanLimits } from './loa-timeline';

const dragThreshold = 5;
const stepDays = 14;

export type Pan = { shift: number; limits: PanLimits; length: number; panTo: (shift: number) => void };

const clamp = (value: number, { min, max }: PanLimits) => Math.min(max, Math.max(min, value));

export function usePan(target: Day | null, limits: PanLimits, length: number): Pan {
    const [state, setState] = useState({ target, shift: 0 });
    const shift = state.target === target ? clamp(state.shift, limits) : 0;
    return { shift, limits, length, panTo: next => setState({ target, shift: clamp(next, limits) }) };
}

export function usePanSurface(pan: Pan) {
    const surface = useRef<HTMLDivElement>(null);
    const latest = useRef(pan);
    latest.current = pan;
    const drag = useRef<{ x: number; shift: number; moved: boolean } | null>(null);
    const daysFor = (pixels: number) => {
        const track = surface.current?.querySelector('[data-pan-track]');
        return track?.clientWidth ? pixels / track.clientWidth * latest.current.length : 0;
    };
    useEffect(() => {
        const element = surface.current;
        if (!element) return;
        const onWheel = (event: WheelEvent) => {
            const distance = event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX;
            if (!distance || (!event.shiftKey && Math.abs(event.deltaY) > Math.abs(event.deltaX))) return;
            event.preventDefault();
            latest.current.panTo(latest.current.shift + daysFor(distance));
        };
        element.addEventListener('wheel', onWheel, { passive: false });
        return () => element.removeEventListener('wheel', onWheel);
    }, []);
    return {
        ref: surface,
        onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
            const onTrack = event.target instanceof Element && event.target.closest('.p4gt, .qcells');
            drag.current = event.button === 0 && onTrack ? { x: event.clientX, shift: pan.shift, moved: false } : null;
        },
        onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
            const current = drag.current;
            if (!current || !event.buttons) return;
            if (!current.moved && Math.abs(event.clientX - current.x) < dragThreshold) return;
            if (!current.moved) event.currentTarget.setPointerCapture(event.pointerId);
            current.moved = true;
            pan.panTo(current.shift + daysFor(current.x - event.clientX));
        },
        onClickCapture: (event: MouseEvent<HTMLDivElement>) => {
            if (drag.current?.moved) event.stopPropagation();
            drag.current = null;
        }
    };
}

export function PanControls({ pan }: { pan: Pan }) {
    const { shift, limits, panTo } = pan;
    return <span className="p4pan">
        <button type="button" className="icb" aria-label="Earlier dates" disabled={shift <= limits.min} onClick={() => panTo(shift - stepDays)}><i className="mi" aria-hidden="true">chevron_left</i></button>
        <button type="button" className="icb" aria-label="Reset dates" disabled={shift === 0} onClick={() => panTo(0)}><i className="mi" aria-hidden="true">today</i></button>
        <button type="button" className="icb" aria-label="Later dates" disabled={shift >= limits.max} onClick={() => panTo(shift + stepDays)}><i className="mi" aria-hidden="true">chevron_right</i></button>
    </span>;
}
