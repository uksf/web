import { useState } from 'react';
import { useEscape } from './dialogs';

export function Toggle({ icon, label, on, onToggle }: { icon: string; label: string; on: boolean; onToggle: () => void }) {
    return <button type="button" className={on ? 'fb on' : 'fb'} aria-pressed={on} onClick={onToggle}><i className="mi">{icon}</i>{label}</button>;
}

function MenuBody({ label, options, selected, onChange, onClose }: { label: string; options: string[]; selected: string[]; onChange: (selected: string[]) => void; onClose: () => void }) {
    useEscape(onClose);
    return <div className="dd fm" role="menu" aria-label={label}>{options.length ? options.map(option => {
        const on = selected.includes(option);
        return <button type="button" className={on ? 'o on' : 'o'} role="menuitemcheckbox" aria-checked={on} key={option}
            onClick={() => onChange(on ? selected.filter(item => item !== option) : [...selected, option])}>
            <i className="mi">{on ? 'check_box' : 'check_box_outline_blank'}</i>{option}</button>;
    }) : <div className="more">Nothing to filter by yet</div>}</div>;
}

export function FilterMenu({ icon, label, options, selected, onChange }: { icon: string; label: string; options: string[]; selected: string[]; onChange: (selected: string[]) => void }) {
    const [open, setOpen] = useState(false);
    return <span style={{ position: 'relative' }} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
        <button type="button" className={selected.length ? 'fb on' : 'fb'} aria-haspopup="menu" aria-expanded={open}
            onClick={() => setOpen(!open)}>
            <i className="mi">{icon}</i>{selected.length ? `${label} · ${selected.length}` : label}</button>
        {open ? <MenuBody label={label} options={options} selected={selected} onChange={onChange} onClose={() => setOpen(false)} /> : null}
    </span>;
}

export const StepButton = ({ up, disabled, onStep }: { up: boolean; disabled: boolean; onStep: (by: number) => void }) =>
    <button type="button" className="ib3 icb lg" aria-label={up ? 'Previous match' : 'Next match'} disabled={disabled}
    onClick={() => onStep(up ? -1 : 1)}>
    <i className="mi">{up ? 'keyboard_arrow_up' : 'keyboard_arrow_down'}</i></button>;
