import { useEffect, useRef } from 'react';

export function useDismiss<T extends HTMLElement>(open: boolean, onDismiss: () => void) {
    const ref = useRef<T>(null);
    const latest = useRef(onDismiss);
    latest.current = onDismiss;
    useEffect(() => {
        if (!open) return;
        const key = (event: KeyboardEvent) => { if (event.key === 'Escape') latest.current(); };
        const pointer = (event: PointerEvent) => { if (ref.current && event.target instanceof Node && !ref.current.contains(event.target)) latest.current(); };
        document.addEventListener('keydown', key);
        document.addEventListener('pointerdown', pointer);
        return () => {
            document.removeEventListener('keydown', key);
            document.removeEventListener('pointerdown', pointer);
        };
    }, [open]);
    return ref;
}
