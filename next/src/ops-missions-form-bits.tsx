import { useId, useState, type CSSProperties, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { Icon } from './ops-missions-bits';
import { Select, type SelectOption } from './ui/select';
import type { WarnoBlock } from './ops-missions-warno';
import type { RichText } from './ui/rich-text-editor';

export type FormValues = Record<string, string | boolean | RichText>;

export function EditForm({ title, cancelHref, submit, off = false, wide = false, extra, values, onSubmit, children }: { title: string; cancelHref: string; submit: string; off?: boolean; wide?: boolean; extra?: ReactNode; values: FormValues; onSubmit?: (values: FormValues) => void; children: ReactNode }) {
    const send = (event: FormEvent) => { event.preventDefault(); if (!off) onSubmit?.(values); };
    return (
        <form className={wide ? 'pn trd full' : 'pn trd'} aria-label={title} onSubmit={send}>
            <div className="ehead"><span className="k2">{title}</span><span className="f" />{extra}<a className="b2" href={cancelHref}>Cancel</a><button type="submit" className={off ? 'b1 off' : 'b1'} aria-disabled={off}><Icon name="check" />{submit}</button></div>
            {children}
        </form>
    );
}

export function TextField({ label, value, placeholder = 'Required', style, host = 'inp2 ', ink, onChange }: { label: string; value: string; placeholder?: string; style?: CSSProperties; host?: string; ink?: string; onChange: (value: string) => void }) {
    const id = useId();
    return <div className="cf" style={style}><label htmlFor={id}>{label}</label><div className={host}><input id={id} className={value ? 'val' : 'ph'} placeholder={placeholder} value={value} style={value || !ink ? undefined : { color: ink }} onChange={event => onChange(event.target.value)} /></div></div>;
}

export function SelectField({ label, options, value, placeholder, host = 'inp2 ', onChange }: { label: string; options: SelectOption[]; value: string; placeholder?: string; host?: string; onChange: (value: string) => void }) {
    const chosen = options.find(option => option.value === value);
    return <div className="cf"><label>{label}</label><Select label={label} className={host} options={options} value={value} onChange={onChange}><span className={chosen ? 'val' : 'ph'}>{chosen?.label ?? placeholder}</span><span className="f" /><Icon name="arrow_drop_down" /></Select></div>;
}

export function CheckField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
    const press = (event: KeyboardEvent) => { if (event.key === ' ') { event.preventDefault(); onChange(!checked); } };
    return <span className="chk" role="checkbox" aria-checked={checked} tabIndex={0} onClick={() => onChange(!checked)} onKeyDown={press}><span className={checked ? 'bx on' : 'bx'} />{label}</span>;
}

export function useFormValues(initial: FormValues) {
    const [values, setValues] = useState(initial);
    const text = (key: string) => String(values[key] ?? '');
    const set = (key: string) => (value: string | boolean | RichText) => setValues(current => ({ ...current, [key]: value }));
    return { values, text, set };
}

const marks: [string, string][] = [['Enemy forces withdrew', 'hl'], ['1 Orange Smoke', 'cor'], ['1 Blue Smoke', 'cbl']];

function marked(text: string) {
    const pattern = new RegExp(`(${marks.map(([label]) => label).join('|')})`);
    return text.split(pattern).filter(Boolean).map(part => {
        const mark = marks.find(([label]) => label === part);
        return mark ? { insert: part, attributes: { [mark[1]]: true } } : { insert: part };
    });
}

export function warnoDelta(blocks: WarnoBlock[]): RichText {
    const ops: RichText['ops'] = [];
    const line = (insert: string, attributes?: Record<string, unknown>) => { ops.push(...marked(insert), attributes ? { insert: '\n', attributes } : { insert: '\n' }); };
    for (const [tag, body] of blocks) {
        if (tag === 'h3') line(body, { header: 3 });
        else if (tag === 'h5') line(body, { header: 5 });
        else if (tag === 'ul') for (const item of body) line(item, { list: 'bullet' });
        else if (tag === 'table') ops.push({ insert: { 'ops-table': body } });
        else if (tag === 'map') ops.push({ insert: { wmap: body } });
        else line(body);
    }
    return { ops };
}

export const statusOptions: SelectOption[] = ['Upcoming', 'Current', 'Past'].map(value => ({ value, label: value }));
export const serverOptions: SelectOption[] = ['Main', 'Training', 'Test'].map(value => ({ value, label: value }));
export const missionFileOptions: SelectOption[] = ['kr_iron_wake_3.Chernarus.pbo', 'kr_grey_heron_1.Chernarus.pbo', 'kr_iron_wake_2.Chernarus.pbo'].map(value => ({ value, label: value }));
