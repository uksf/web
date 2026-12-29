import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export type SelectOption = { value: string; label: string; content?: ReactNode };

export function Select<T extends string>({ id: controlId, label, options, value, onChange, className = '', iconClassName = '', listClassName = '', tip, render, children }: { id?: string; label?: string; options: readonly (SelectOption | T)[]; value: T; onChange: (value: T) => void; className?: string; iconClassName?: string; listClassName?: string; tip?: string; render?: (option: SelectOption) => ReactNode; children?: ReactNode | ((option: SelectOption) => ReactNode) }) {
    const id = useId();
    const button = useRef<HTMLButtonElement>(null);
    const list = useRef<HTMLDivElement>(null);
    const search = useRef('');
    const anchor = useRef({ left: 0, top: 0 });
    const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const [position, setPosition] = useState<{ left: number; top: number; minWidth: number; maxWidth: number; maxHeight?: number }>({ left: 0, top: 0, minWidth: 0, maxWidth: 0 });
    const items = options.map(option => typeof option === 'string' ? { value: option, label: option } : option);
    const selected = items.findIndex(option => option.value === value);

    useEffect(() => {
        if (!open) return;
        const dismiss = (event: PointerEvent) => {
            if (!button.current?.contains(event.target as Node) && !list.current?.contains(event.target as Node)) setOpen(false);
        };
        const close = () => setOpen(false);
        const scroll = (event: Event) => {
            if (event.target instanceof Node && list.current?.contains(event.target)) return;
            const rect = button.current?.getBoundingClientRect();
            if (!rect || rect.left !== anchor.current.left || rect.top !== anchor.current.top) close();
        };
        document.addEventListener('pointerdown', dismiss);
        window.addEventListener('resize', close);
        window.addEventListener('scroll', scroll, true);
        return () => {
            document.removeEventListener('pointerdown', dismiss);
            window.removeEventListener('resize', close);
            window.removeEventListener('scroll', scroll, true);
        };
    }, [open]);
    useLayoutEffect(() => {
        if (!open || !list.current || !button.current) return;
        const { top, bottom } = button.current.getBoundingClientRect();
        const { offsetHeight: height, offsetWidth: width } = list.current;
        setPosition(current => ({ ...current, left: Math.max(8, Math.min(current.left, window.innerWidth - width - 8)) }));
        const below = window.innerHeight - bottom;
        if (height <= below) return;
        const above = top > below;
        setPosition(current => ({ ...current, top: above ? Math.max(0, top - height) : bottom, maxHeight: Math.min(height, above ? top : below) }));
    }, [open]);
    useEffect(() => () => clearTimeout(searchTimer.current), []);
    useEffect(() => {
        if (!open || !list.current) return;
        const option = document.getElementById(`${id}-option-${active}`);
        if (!option) return;
        const listBox = list.current.getBoundingClientRect();
        const optionBox = option.getBoundingClientRect();
        if (optionBox.top < listBox.top) list.current.scrollTop -= listBox.top - optionBox.top;
        else if (optionBox.bottom > listBox.bottom) list.current.scrollTop += optionBox.bottom - listBox.bottom;
    }, [active, id, open]);

    const show = (index: number) => {
        if (!items.length) return;
        const rect = button.current!.getBoundingClientRect();
        anchor.current = { left: rect.left, top: rect.top };
        setPosition({ left: rect.left, top: rect.bottom, minWidth: rect.width, maxWidth: Math.min(window.innerWidth - 16, Math.max(rect.width, 320)) });
        setActive(Math.max(0, index));
        setOpen(true);
    };
    const choose = (index: number) => {
        const option = items[index];
        if (option) onChange(option.value as T);
        setOpen(false);
        button.current?.focus();
    };
    const keyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
        if (!items.length) return;
        const index = open ? active : Math.max(0, selected);
        if (event.key === 'Tab') { setOpen(false); return; }
        if (event.key === 'Escape' && open) { event.preventDefault(); setOpen(false); return; }
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            if (open) choose(active); else show(index);
            return;
        }
        const next = event.key === 'ArrowDown' ? Math.min(items.length - 1, index + 1) : event.key === 'ArrowUp' ? Math.max(0, index - 1) : event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : -1;
        if (next >= 0) { event.preventDefault(); if (open) setActive(next); else show(next); return; }
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
            search.current += event.key.toLocaleLowerCase();
            clearTimeout(searchTimer.current);
            searchTimer.current = setTimeout(() => { search.current = ''; }, 500);
            const repeated = search.current.length > 1 && [...search.current].every(character => character === search.current[0]);
            const query = repeated ? search.current[0] : search.current;
            const start = repeated ? (index + 1) % items.length : 0;
            const offset = [...items.slice(start), ...items.slice(0, start)].findIndex(option => option.label.toLocaleLowerCase().startsWith(query));
            const match = offset < 0 ? -1 : (start + offset) % items.length;
            if (match >= 0) { if (open) setActive(match); else show(match); }
        }
    };

    const shown = items[selected];
    const labelNode = shown ? render?.(shown) ?? shown.content ?? shown.label : null;
    const icon = iconClassName ? <i className={iconClassName}>arrow_drop_down</i> : null;
    const closed = typeof children === 'function' ? (shown ? children(shown) : null) : children ?? <>{labelNode}{icon}</>;
    return <><button ref={button} id={controlId} type="button" className={className} role="combobox" aria-label={label} data-tip={tip} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? id : undefined} aria-activedescendant={open ? `${id}-option-${active}` : undefined} onClick={() => open ? setOpen(false) : show(Math.max(0, selected))} onKeyDown={keyDown}>{closed}</button>{open && createPortal(<div ref={list} id={id} role="listbox" className={`ui-select-list ${listClassName}`.trim()} style={{ position: 'fixed', width: 'max-content', boxSizing: 'border-box', ...position }}>{items.map((option, index) => <div id={`${id}-option-${index}`} role="option" aria-selected={index === selected} className={index === active ? 'active' : ''} key={option.value} onPointerMove={() => setActive(index)} onClick={() => choose(index)}>{option.content ?? option.label}</div>)}</div>, document.body)}</>;
}
