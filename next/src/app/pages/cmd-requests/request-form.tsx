import { useState, type FormEvent, type ReactNode } from 'react';
import { Select } from '../../../ui/command-requests-select';
import { ChipPicker, type Option } from './chip-picker';
import { createPath, multiRecipient, useMembers, usePositions, useValueOptions, valueLabel, type RequestKind } from './request-kinds';
import { useSend, type Call } from './send';

export type FooterState = { formId: string; disabled: boolean; pending: boolean; label: string; danger: boolean };

function Pick({ label, options, value, onChange, optional = false, placeholder = 'Select' }: { label: string; options: Option[]; value: string; onChange: (value: string) => void; optional?: boolean; placeholder?: string }) {
    const current = options.find(option => option.value === value);
    return <div className="cf"><label>{label}{optional ? <> <span className="nt2">optional</span></> : null}</label>
        <Select label={label} className={`dsel${current ? '' : ' ph'}`} value={current?.label ?? ''} placeholder={placeholder} options={options.map(option => option.label)} onChange={next => onChange(options.find(option => option.label === next)?.value ?? '')} />
    </div>;
}

function body(kind: Exclude<RequestKind, 'training'>, recipient: string, value: string, secondary: string, reason: string): unknown {
    if (kind === 'discharge') return { recipient, reason };
    if (kind === 'medic') return { recipient, troopId: value, reason };
    if (kind === 'position') return { recipient, value, secondaryValue: secondary, reason };
    return { recipient, value, reason };
}

export function RequestForm({ kind, memberIds, onDone, footer }: { kind: Exclude<RequestKind, 'training'>; memberIds: string[]; onDone: () => void; footer: (state: FooterState) => ReactNode }) {
    const multi = multiRecipient(kind);
    const [recipients, setRecipients] = useState<string[]>(multi ? memberIds : []);
    const [recipient, setRecipient] = useState(multi ? '' : memberIds[0] ?? '');
    const [value, setValue] = useState('');
    const [secondary, setSecondary] = useState('');
    const [reason, setReason] = useState('');
    const members = useMembers(kind === 'discharge');
    const values = useValueOptions(kind, recipient);
    const positions = usePositions(kind === 'position' ? recipient : '', value);
    const { pending, send } = useSend(onDone);
    const targets = multi ? recipients : recipient ? [recipient] : [];
    const needsValue = kind !== 'discharge' && kind !== 'medic';
    const ready = targets.length > 0 && (!needsValue || !!value) && (kind !== 'position' || !!secondary) && !!reason.trim();
    const formId = `cmdreq-form-${kind}`;
    const submit = async (event: FormEvent) => {
        event.preventDefault();
        if (!ready || pending) return;
        const sent = targets.map((target): Call => ['POST', createPath[kind], body(kind, target, value, secondary, reason)]);
        const failed = await send(sent);
        if (!failed.length) return;
        const left = targets.filter((_, index) => failed.includes(index));
        if (multi) setRecipients(left);
        else setRecipient(left[0] ?? '');
    };
    const pickRecipient = (next: string) => { setRecipient(next); if (kind === 'position' || kind === 'removal') { setValue(''); setSecondary(''); } };
    const label = kind === 'discharge' ? 'Submit discharge request' : targets.length > 1 ? `Submit ${targets.length} requests` : 'Submit request';
    return <>
        <form id={formId} className="frm" onSubmit={submit} aria-label={kind}>
            {multi ? <ChipPicker label="Recipients" placeholder="Add recipient" options={members} value={recipients} onChange={setRecipients} /> : <Pick label="Recipient" options={members} value={recipient} onChange={pickRecipient} />}
            {kind !== 'discharge' ? <Pick label={valueLabel[kind]!} options={values} value={value} optional={kind === 'medic'} onChange={next => { setValue(next); setSecondary(''); }} /> : null}
            {kind === 'position' ? <Pick label="Position" options={positions} value={secondary} onChange={setSecondary} /> : null}
            {kind === 'discharge' ? <div className="hint2 warn"><i className="mi" aria-hidden="true">warning</i><span>When it is approved, they are discharged and removed from every unit</span></div> : null}
            <div className="cf"><label htmlFor={`${formId}-reason`}>Reason</label><textarea id={`${formId}-reason`} className="rsx" placeholder="Why is this needed?" value={reason} onChange={event => setReason(event.target.value)} /></div>
        </form>
        {footer({ formId, disabled: !ready || pending, pending, label, danger: kind === 'discharge' })}
    </>;
}
