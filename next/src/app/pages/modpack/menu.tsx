import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

export type MenuItem = { label: ReactNode; key: string; icon?: string; tone?: string; disabled?: boolean; onSelect?: () => void; href?: string; external?: boolean };

export function Menu({ trigger, label, className, items }: { trigger: ReactNode; label: string; className: string; items: MenuItem[] }) {
    const id = useId();
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLSpanElement>(null);
    useEffect(() => {
        if (!open) return;
        const outside = (event: PointerEvent) => {
            if (!root.current?.contains(event.target as Node)) setOpen(false);
        };
        const key = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setOpen(false);
        };
        document.addEventListener('pointerdown', outside);
        document.addEventListener('keydown', key);
        root.current?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus();
        return () => {
            document.removeEventListener('pointerdown', outside);
            document.removeEventListener('keydown', key);
        };
    }, [open]);
    const close = () => setOpen(false);
    return (
        <span className="mpk-menu" ref={root}>
            <button type="button" className={className} aria-label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>
                {trigger}
            </button>
            {open ? (
                <div className="mpk-pop" role="menu" id={id} aria-label={label}>
                    {items.map((item) =>
                        item.href ? (
                            <a
                                key={item.key}
                                role="menuitem"
                                href={item.href}
                                target={item.external ? '_blank' : undefined}
                                rel={item.external ? 'nofollow noreferrer' : undefined}
                                className={item.tone}
                                onClick={close}
                            >
                                {item.icon ? <i className="mi">{item.icon}</i> : null}
                                {item.label}
                            </a>
                        ) : (
                            <button
                                key={item.key}
                                type="button"
                                role="menuitem"
                                className={item.tone}
                                disabled={item.disabled}
                                onClick={() => {
                                    close();
                                    item.onSelect?.();
                                }}
                            >
                                {item.icon ? <i className="mi">{item.icon}</i> : null}
                                {item.label}
                            </button>
                        )
                    )}
                </div>
            ) : null}
        </span>
    );
}
