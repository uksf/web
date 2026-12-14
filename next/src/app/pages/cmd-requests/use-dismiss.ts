import { useEffect, useRef } from 'react';

export function useDismiss<T extends HTMLElement>(onDismiss: () => void) {
    const ref = useRef<T>(null);
    const dismiss = useRef(onDismiss);
    dismiss.current = onDismiss;
    useEffect(() => {
        const previous = document.activeElement;
        ref.current?.focus();
        const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented) dismiss.current(); };
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('keydown', onKey);
            if (previous instanceof HTMLElement) previous.focus();
        };
    }, []);
    return ref;
}
