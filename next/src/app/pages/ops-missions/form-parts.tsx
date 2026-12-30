import { useId, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon, Section } from '../../../ops-missions-bits';
import { RichTextEditor, type RichText } from '../../../ui/rich-text-editor';

export function EditForm({ title, cancel, submit, off = false, pending = false, spin = pending, wide = false, extra, onSubmit, children }:
    { title: string; cancel: string; submit: string; off?: boolean; pending?: boolean; spin?: boolean; wide?: boolean;
    extra?: ReactNode; onSubmit: () => void; children: ReactNode }) {
    const send = (event: FormEvent) => { event.preventDefault(); if (!off && !pending) onSubmit(); };
    return <form className={wide ? 'pn trd full' : 'pn trd'} aria-label={title} onSubmit={send}>
        <div className="ehead"><span className="k2">{title}</span><span className="f" />{extra}
            <Link className="b2" to={cancel}>Cancel</Link><button type="submit" className={off ? 'b1 off' : 'b1'} aria-disabled={off || pending} aria-busy={spin || undefined}>
            <Icon name="check" />{submit}</button></div>
        {children}
    </form>;
}

export function Field({ label, value, placeholder = 'Required', type = 'text', error, host = 'inp2 ', onChange }:
    { label: string; value: string; placeholder?: string; type?: 'text' | 'date' | 'time';
    error?: string; host?: string; onChange: (value: string) => void }) {
    const id = useId();
    return <div className="cf"><label htmlFor={id}>{label}</label>
        <div className={host}><input id={id} type={type} className={value ? 'val' : 'ph'} placeholder={placeholder} value={value}
        aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined}
        onChange={event => onChange(event.target.value)} /></div>
        {error ? <small className="err" id={`${id}-error`}>{error}</small> : null}</div>;
}

export function Brief({ title, label, value, placeholder, prose, onChange }: { title: string; label: string; value?: RichText; placeholder?: string; prose?: boolean; onChange: (value: RichText) => void }) {
    return <><Section title={title} /><RichTextEditor label={label} value={value} placeholder={placeholder} prose={prose} onChange={onChange} /></>;
}

export const toDateInput = (iso: string | null | undefined) => {
    if (!iso) return '';
    const date = new Date(iso);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

export function fromDateInput(value: string, time = '00:00'): string | undefined {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !/^\d{2}:\d{2}$/.test(time)) return undefined;
    const [year, month, day] = value.split('-').map(Number);
    const [hours, minutes] = time.split(':').map(Number);
    const date = new Date(year, month - 1, day, hours, minutes);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day ||
        date.getHours() !== hours || date.getMinutes() !== minutes) return undefined;
    return date.toISOString();
}
