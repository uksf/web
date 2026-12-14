import { useState, type DragEvent, type KeyboardEvent } from 'react';

export function moveItem<T>(items: T[], from: number, to: number): T[] {
    const next = [...items];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    return next;
}

export function useReorder<T extends { id: string }>(items: T[], onMove: (next: T[]) => void, disabled: boolean) {
    const [dragged, setDragged] = useState<string | null>(null);
    const [over, setOver] = useState<string | null>(null);
    const move = (from: number, to: number) => {
        if (disabled || from === to || to < 0 || to >= items.length) return;
        onMove(moveItem(items, from, to));
    };
    const row = (item: T, index: number) => ({
        onDragOver: (event: DragEvent) => { if (!dragged) return; event.preventDefault(); setOver(item.id); },
        onDrop: (event: DragEvent) => {
            event.preventDefault();
            const from = items.findIndex(entry => entry.id === dragged);
            setDragged(null);
            setOver(null);
            if (from >= 0) move(from, index);
        },
        dragging: dragged === item.id,
        over: over === item.id && dragged !== item.id
    });
    const handle = (item: T, index: number, label: string) => ({
        type: 'button' as const,
        draggable: !disabled,
        'aria-label': `Move ${label}`,
        title: 'Drag to reorder, or use the arrow keys',
        onDragStart: (event: DragEvent) => { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', item.id); setDragged(item.id); },
        onDragEnd: () => { setDragged(null); setOver(null); },
        onKeyDown: (event: KeyboardEvent) => {
            if (event.key === 'ArrowUp') { event.preventDefault(); move(index, index - 1); }
            if (event.key === 'ArrowDown') { event.preventDefault(); move(index, index + 1); }
        }
    });
    return { row, handle };
}
