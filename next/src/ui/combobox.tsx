import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import './combobox.css';

export type ComboOption = { value: string; label: string; blocked?: string };

export const filterHint = 'Type to filter';

type Common = { id?: string; label: string; options: ComboOption[]; loading?: boolean; disabled?: boolean; placeholder: string; className?: string; listClassName?: string };
type SingleProps = Common & { multiple?: false; value: string; onChange: (value: string) => void };
type MultiProps = Common & { multiple: true; value: string[]; onChange: (value: string[]) => void };

export function matchOptions(options: ComboOption[], text: string): ComboOption[] {
    const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return options.filter(option => words.every(word => option.label.toLowerCase().includes(word)));
}

const firstOpen = (options: ComboOption[]) => Math.max(0, options.findIndex(option => !option.blocked));

export function Combobox(props: SingleProps | MultiProps) {
    const { label, options, loading = false, disabled = false, placeholder, className = '', listClassName = '' } = props;
    const ownId = useId();
    const id = props.id ?? ownId;
    const input = useRef<HTMLInputElement>(null);
    const [text, setText] = useState('');
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const chosen = props.multiple ? props.value : [];
    const selected = props.multiple ? undefined : options.find(option => option.value === props.value && !option.blocked);
    const unchosen = props.multiple ? options.filter(option => !chosen.includes(option.value)) : options;
    const shown = matchOptions(unchosen, text);
    const listed = open && !disabled && (loading || shown.length > 0 || text.trim() !== '');

    useEffect(() => {
        if (listed) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: 'nearest' });
    }, [active, id, listed]);

    const show = () => {
        if (open || disabled) return;
        setText('');
        setActive(selected ? options.indexOf(selected) : firstOpen(unchosen));
        setOpen(true);
    };
    const close = () => { setOpen(false); setText(''); };
    const choose = (option: ComboOption | undefined) => {
        if (!option || option.blocked) return;
        setText('');
        setActive(0);
        setOpen(false);
        if (props.multiple) props.onChange([...props.value, option.value]);
        else props.onChange(option.value);
    };
    const type = (next: string) => {
        const filter = open || !selected || !next.startsWith(selected.label) ? next : next.slice(selected.label.length);
        setText(filter);
        setActive(firstOpen(matchOptions(unchosen, filter)));
        setOpen(true);
    };
    const key = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'ArrowDown') { event.preventDefault(); if (open) setActive(Math.min(active + 1, shown.length - 1)); else show(); }
        else if (event.key === 'ArrowUp') { event.preventDefault(); setActive(Math.max(active - 1, 0)); }
        else if (event.key === 'Enter') { event.preventDefault(); if (open) choose(shown[active]); else show(); }
        else if (event.key === 'Escape' && open) { event.stopPropagation(); close(); }
        else if (event.key === 'Backspace' && props.multiple && !text && props.value.length) props.onChange(props.value.slice(0, -1));
    };
    const labelOf = (value: string) => options.find(option => option.value === value)?.label ?? value;
    const field = <input ref={input} id={id} disabled={disabled} role="combobox" aria-label={label} aria-busy={loading} aria-expanded={listed} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={listed && shown[active] ? `${id}-${active}` : undefined}
        placeholder={open ? filterHint : placeholder} value={open || props.multiple ? text : selected?.label ?? ''} autoComplete="off" spellCheck={false}
        onChange={event => type(event.target.value)} onBlur={close} onKeyDown={key} />;
    const list = listed ? <div className={`ui-combo-list ${listClassName}`.trim()} id={`${id}-list`} role="listbox" aria-label={label}>
        {shown.length ? shown.map((option, index) => <div key={option.value} id={`${id}-${index}`} role="option" aria-selected={props.multiple ? false : option.value === props.value} aria-disabled={option.blocked ? true : undefined} className={index === active ? 'on' : ''}
            onPointerMove={() => setActive(index)} onMouseDown={event => event.preventDefault()} onClick={() => choose(option)}>{option.label}{option.blocked ? <>{' '}<small>{option.blocked}</small></> : null}</div>)
            : <div className="ui-combo-none">{loading ? 'Loading' : 'No matches'}</div>}
    </div> : null;
    const fromTrigger = (target: EventTarget) => target instanceof Element && !target.closest('button, input, .ui-combo-list');
    const press = (event: MouseEvent<HTMLDivElement>) => {
        const { target, currentTarget, clientX, clientY } = event;
        if (!(target instanceof Element) || target.closest('button, .ui-combo-list')) return;
        const box = currentTarget.getBoundingClientRect();
        const outside = clientX < box.left || clientX > box.right || clientY < box.top || clientY > box.bottom;
        const fromLabel = outside && (clientX > 0 || clientY > 0);
        if (fromLabel) return;
        if (open && target.closest('.ui-combo-arrow')) close();
        else show();
        if (fromTrigger(target)) input.current?.focus();
    };
    return <div className={`ui-combo${props.multiple ? ' many' : ' one'}${open ? ' open' : ''}${disabled ? ' off' : ''} ${className}`.trim()} onPointerUp={event => { if (fromTrigger(event.target)) input.current?.focus(); }} onMouseDown={event => { if (fromTrigger(event.target)) event.preventDefault(); }} onClick={press}>
        {props.multiple ? props.value.map(value => <button type="button" className="cp2" key={value} aria-label={`Remove ${labelOf(value)}`} onClick={() => props.onChange(props.value.filter(entry => entry !== value))}>{labelOf(value)}<i className="mi" aria-hidden="true">close</i></button>) : null}
        {field}
        {props.multiple ? null : <i className="mi ui-combo-arrow" aria-hidden="true">{open ? 'arrow_drop_up' : 'arrow_drop_down'}</i>}
        {list}
    </div>;
}
