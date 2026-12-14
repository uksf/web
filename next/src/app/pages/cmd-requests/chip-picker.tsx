import { useId, useState, type KeyboardEvent } from 'react';

export type Option = { value: string; label: string };

export function ChipPicker({ label, placeholder, options, value, onChange }: { label: string; placeholder: string; options: Option[]; value: string[]; onChange: (value: string[]) => void }) {
    const id = useId();
    const [text, setText] = useState('');
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const matches = options.filter(option => !value.includes(option.value) && option.label.toLowerCase().includes(text.trim().toLowerCase())).slice(0, 8);
    const add = (option: Option | undefined) => {
        if (!option) return;
        onChange([...value, option.value]);
        setText('');
        setActive(0);
        setOpen(false);
    };
    const key = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'ArrowDown') { event.preventDefault(); setOpen(true); setActive(Math.min(active + 1, matches.length - 1)); }
        else if (event.key === 'ArrowUp') { event.preventDefault(); setActive(Math.max(active - 1, 0)); }
        else if (event.key === 'Enter') { event.preventDefault(); if (open) add(matches[active]); }
        else if (event.key === 'Escape' && open) { event.stopPropagation(); setOpen(false); }
        else if (event.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1));
    };
    const show = open && matches.length > 0;
    return <div className="cf">
        <label htmlFor={id}>{label}</label>
        <div className="chips cmdreq-pick">
            {value.map(item => <button type="button" className="cp2" key={item} aria-label={`Remove ${options.find(option => option.value === item)?.label ?? item}`} onClick={() => onChange(value.filter(entry => entry !== item))}>{options.find(option => option.value === item)?.label ?? item}<i className="mi" aria-hidden="true">close</i></button>)}
            <input id={id} className="ph" role="combobox" aria-expanded={show} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={show ? `${id}-${active}` : undefined} placeholder={placeholder} value={text} autoComplete="off"
                onChange={event => { setText(event.target.value); setOpen(true); setActive(0); }} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={key} />
            {show ? <div className="cmdreq-options" id={`${id}-list`} role="listbox" aria-label={label}>{matches.map((option, index) => <div key={option.value} id={`${id}-${index}`} role="option" aria-selected={index === active} className={index === active ? 'on' : ''} onPointerDown={event => { event.preventDefault(); add(option); }}>{option.label}</div>)}</div> : null}
        </div>
    </div>;
}
