import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { BoardCard } from './info-api';
import type { CardDrop } from './board-model';

export type Dragging = { card: BoardCard; from: number; x: number; y: number; width: number; over: number | null };

const holdMs = 350;
const moveSlop = 6;

function dropAt(x: number, y: number, cardId: string): { column: number; index: number } | null {
    const target = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-column]');
    if (!target) return null;
    const column = Number(target.dataset.column);
    if (target.dataset.drop === 'end') {
        const count = Number(target.dataset.count);
        return { column, index: Number.isFinite(count) ? count : 0 };
    }
    const cards = [...target.querySelectorAll<HTMLElement>('[data-card]')].filter(element => element.dataset.card !== cardId);
    const index = cards.filter(element => {
        const rect = element.getBoundingClientRect();
        return rect.top + rect.height / 2 < y;
    }).length;
    return { column, index };
}

export function useCardDrag(onDrop: (drop: CardDrop) => void) {
    const [dragging, setDragging] = useState<Dragging | null>(null);
    const pending = useRef<{ card: BoardCard; from: number; x: number; y: number; width: number; touch: boolean; timer?: ReturnType<typeof setTimeout> } | null>(null);
    const suppressClick = useRef(false);
    const latest = useRef(onDrop);
    latest.current = onDrop;
    const active = useRef<Dragging | null>(null);
    active.current = dragging;

    useEffect(() => {
        const begin = (x: number, y: number) => {
            const start = pending.current;
            if (!start) return;
            clearTimeout(start.timer);
            pending.current = null;
            setDragging({ card: start.card, from: start.from, x, y, width: start.width, over: start.from });
        };
        const move = (event: PointerEvent) => {
            const start = pending.current;
            if (start) {
                const far = Math.hypot(event.clientX - start.x, event.clientY - start.y) > moveSlop;
                if (far && start.touch) { clearTimeout(start.timer); pending.current = null; }
                else if (far) begin(event.clientX, event.clientY);
                return;
            }
            const current = active.current;
            if (!current) return;
            const drop = dropAt(event.clientX, event.clientY, current.card.id);
            setDragging({ ...current, x: event.clientX, y: event.clientY, over: drop?.column ?? null });
        };
        const up = (event: PointerEvent) => {
            if (pending.current) { clearTimeout(pending.current.timer); pending.current = null; }
            const current = active.current;
            if (!current) return;
            suppressClick.current = true;
            setTimeout(() => { suppressClick.current = false; }, 0);
            setDragging(null);
            const drop = dropAt(event.clientX, event.clientY, current.card.id);
            if (drop) latest.current({ cardId: current.card.id, from: current.from, to: drop.column, index: drop.index });
        };
        const cancel = () => {
            if (pending.current) { clearTimeout(pending.current.timer); pending.current = null; }
            setDragging(null);
        };
        const touchMove = (event: TouchEvent) => { if (active.current) event.preventDefault(); };
        const hold = (event: Event) => { if (active.current || pending.current?.touch) event.preventDefault(); };
        document.addEventListener('pointermove', move);
        document.addEventListener('pointerup', up);
        document.addEventListener('pointercancel', cancel);
        document.addEventListener('touchmove', touchMove, { passive: false });
        document.addEventListener('contextmenu', hold);
        return () => {
            document.removeEventListener('pointermove', move);
            document.removeEventListener('pointerup', up);
            document.removeEventListener('pointercancel', cancel);
            document.removeEventListener('touchmove', touchMove);
            document.removeEventListener('contextmenu', hold);
        };
    }, []);

    const start = (card: BoardCard, from: number) => (event: ReactPointerEvent<HTMLElement>) => {
        if (event.button !== 0) return;
        const touch = event.pointerType !== 'mouse';
        const width = event.currentTarget.getBoundingClientRect().width;
        const { clientX: x, clientY: y } = event;
        pending.current = { card, from, x, y, width, touch };
        if (touch) pending.current.timer = setTimeout(() => {
            const held = pending.current;
            if (!held) return;
            pending.current = null;
            setDragging({ card: held.card, from: held.from, x: held.x, y: held.y, width: held.width, over: held.from });
        }, holdMs);
    };

    return { dragging, start, clickAllowed: () => !suppressClick.current };
}
