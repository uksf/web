import { BusyButton } from '../../../ui/busy-button';
import { useState, type KeyboardEvent } from 'react';
import { isOp, isTraining, londonBoundary, parseUkDay, ukHour, ukToday, type Day } from './loa-dates';
import { PersDialog } from './pers-dialog';

export type LoaForm = { reason: string; start: string; end: string; emergency: boolean };
export type LoaBody = { reason: string; start: Date; end: Date; emergency: boolean; late: boolean };
type Problems = { start: string | null; end: string | null; late: boolean; body: LoaBody | null };

const empty: LoaForm = { reason: '', start: '', end: '', emergency: false };

export function loaProblems(values: LoaForm, today: Day, hour: number): Problems {
    const start = parseUkDay(values.start), end = parseUkDay(values.end);
    const startError = start === null ? values.start ? 'Enter a valid date (dd/mm/yyyy)' : null : start < today ? 'Start date cannot be in the past' : null;
    const endError = end === null ? values.end ? 'Enter a valid date (dd/mm/yyyy)' : null : end < today ? 'End date cannot be in the past' : start !== null && end < start ? 'End date cannot be before start date' : null;
    const late = start === today && (isOp(start) || isTraining(start)) && hour >= 12;
    const ready = !!values.reason.trim() && start !== null && end !== null && !startError && !endError;
    return { start: startError, end: endError, late, body: ready ? { reason: values.reason, start: londonBoundary(start, false), end: londonBoundary(end, true), emergency: late && values.emergency, late } : null };
}

function Checkbox({ checked, label, onChange }: { checked: boolean; label: string; onChange: (checked: boolean) => void }) {
    const key = (event: KeyboardEvent) => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); onChange(!checked); } };
    return <span className="chk" role="checkbox" aria-checked={checked} tabIndex={0} onClick={() => onChange(!checked)} onKeyDown={key}><span className={checked ? 'bx on' : 'bx'} aria-hidden="true" />{label}</span>;
}

function formatDateInput(value: string): string {
    const digits = value.replace(/\D/g, '').slice(0, 8);
    return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/');
}

function DateField({ id, label, value, error, onChange }: { id: string; label: string; value: string; error: string | null; onChange: (value: string) => void }) {
    return <div className="cf"><label htmlFor={id}>{label}</label><div className={error ? 'inp2 er' : 'inp2'}><input id={id} inputMode="numeric" autoComplete="off" placeholder="dd/mm/yyyy" aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} value={value} onChange={event => onChange(formatDateInput(event.target.value))} /><i className="mi" aria-hidden="true">calendar_today</i></div>{error ? <span className="er3" id={`${id}-error`}>{error}</span> : null}</div>;
}

export function NewLoaDialog({ today, hour, sheet, busy, onClose, onSubmit }: { today: Day; hour: number; sheet: boolean; busy: boolean; onClose: () => void; onSubmit: (body: LoaBody) => void }) {
    const [values, setValues] = useState(empty);
    const [snapshot, setSnapshot] = useState({ today, hour });
    const set = (patch: Partial<LoaForm>) => setValues(current => ({ ...current, ...patch }));
    const problems = loaProblems(values, snapshot.today, snapshot.hour);
    const ready = !!problems.body && !busy;
    const submit = () => {
        const now = new Date();
        const current = { today: ukToday(now), hour: ukHour(now) };
        setSnapshot(current);
        const body = loaProblems(values, current.today, current.hour).body;
        if (body && !busy) onSubmit(body);
    };
    const footer = sheet
        ? <BusyButton type="submit" className="gd wide" busy={busy} disabled={!ready}>Submit</BusyButton>
        : <div className="dft2"><button type="button" className="gb" onClick={onClose}>Cancel</button><span className="f" /><BusyButton type="submit" className="gd" busy={busy} disabled={!ready}>Submit</BusyButton></div>;
    return <PersDialog title="New LOA" sheet={sheet} onClose={onClose} onSubmit={submit} head={<div className="gmt">All dates are in GMT</div>} footer={footer}>
        <div className="dbd">
            <div className="cf"><label htmlFor="loa-reason">Reason</label><div className="inp2 ta"><textarea id="loa-reason" required placeholder="Why you will be away" value={values.reason} onChange={event => set({ reason: event.target.value })} /></div></div>
            <div className="row2"><DateField id="loa-start" label="Start date" value={values.start} error={problems.start} onChange={start => set({ start })} /><DateField id="loa-end" label="End date (inclusive)" value={values.end} error={problems.end} onChange={end => set({ end })} /></div>
            {problems.late ? <><div className="nt"><i className="mi" aria-hidden="true">schedule</i><span>This LOA starts today, after 12:00 on a training day, so it is marked late</span></div><Checkbox checked={values.emergency} label="Emergency" onChange={emergency => set({ emergency })} /><span className="chkh">If this is an emergency, tick this box</span></> : null}
        </div>
    </PersDialog>;
}
