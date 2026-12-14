import { useState, type KeyboardEvent } from 'react';

export type LoaForm = { reason: string; start: string; end: string; emergency: boolean };
type DialogProps = { initial: LoaForm; today: string; closeHref: string; phone?: boolean; onSubmit: (values: LoaForm) => void };

const parse = (value: string) => {
    const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
    return match ? Number(match[3] + match[2] + match[1]) : null;
};

export function loaProblems(values: LoaForm, today: string) {
    const start = parse(values.start), end = parse(values.end);
    const error = start !== null && end !== null && end < start ? 'End date cannot be before start date' : null;
    return { error, late: start !== null && start === parse(today), ready: !!values.reason.trim() && start !== null && end !== null && !error };
}

export function Checkbox({ checked, label, onChange }: { checked: boolean; label: string; onChange: (checked: boolean) => void }) {
    const key = (event: KeyboardEvent) => { if (event.key === ' ') { event.preventDefault(); onChange(!checked); } };
    return <span className="chk" role="checkbox" aria-checked={checked} tabIndex={0} onClick={() => onChange(!checked)} onKeyDown={key}><span className={checked ? 'bx on' : 'bx'} />{label}</span>;
}

function DateField({ id, label, value, bad, onChange }: { id: string; label: string; value: string; bad?: boolean; onChange: (value: string) => void }) {
    return <div className="cf"><label htmlFor={id}>{label}</label><div className={bad ? 'inp2 er' : 'inp2'}><input id={id} className={value ? 'val' : 'ph'} inputMode="numeric" placeholder="dd/mm/yyyy" aria-invalid={bad || undefined} value={value} onChange={event => onChange(event.target.value)} /><span className="f" /><i className="mi">calendar_today</i></div>{bad ? <span className="er3">End date cannot be before start date</span> : null}</div>;
}

export function NewLoaDialog({ initial, today, closeHref, phone = false, onSubmit }: DialogProps) {
    const [values, setValues] = useState(initial);
    const set = (patch: Partial<LoaForm>) => setValues({ ...values, ...patch });
    const { error, late, ready } = loaProblems(values, today);
    const body = <div className="dbd">
        <div className="cf"><label htmlFor="loa-reason">Reason</label><div className="inp2 ta"><textarea id="loa-reason" className={values.reason ? 'val' : 'ph'} placeholder="Why you will be away" value={values.reason} onChange={event => set({ reason: event.target.value })} /></div></div>
        <div className="row2"><DateField id="loa-start" label="Start date" value={values.start} onChange={start => set({ start })} /><DateField id="loa-end" label="End date (inclusive)" value={values.end} bad={!!error} onChange={end => set({ end })} /></div>
        {late ? <><div className="nt"><i className="mi">schedule</i><span>This LOA starts today, after 12:00 on a training day, so it is marked late</span></div><Checkbox checked={values.emergency} label="Emergency" onChange={emergency => set({ emergency })} /><span className="chkh">If this is an emergency, tick this box</span></> : null}
    </div>;
    const submit = (event: React.FormEvent) => { event.preventDefault(); if (ready) onSubmit(values); };
    const close = <a href={closeHref} className="ib" aria-label="Close"><i className="mi">close</i></a>;
    if (phone) return <form className="nlx fs" aria-label="New LOA" onSubmit={submit}><div className="fsh">{close}<span className="ttl3" style={{ fontSize: 18 }}>New LOA</span></div><div className="gmt" style={{ marginTop: 0 }}>All dates are in GMT</div>{body}<span className="f" /><button type="submit" className="gd wide" disabled={!ready}>Submit</button></form>;
    return <><div className="ovl" /><form className="dlg3" role="dialog" aria-label="New LOA" style={{ width: 520, marginLeft: -218 }} onSubmit={submit}><div className="dh"><span className="ttl3">New LOA</span><span className="f" />{close}</div><div className="gmt">All dates are in GMT</div>{body}<div className="dft2"><a href={closeHref} className="gb">Cancel</a><span className="f" /><button type="submit" className={ready ? 'gd' : 'gd off2'} disabled={!ready}>Submit</button></div></form></>;
}
