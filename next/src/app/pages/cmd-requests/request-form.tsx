import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { Combobox } from '../../../ui/combobox';
import { ChipPicker, type Option } from './chip-picker';
import { OptionsStatus, optionsLoading, optionsReady } from './options-status';
import { blockHeld, blockHolders, createPath, multiRecipient, useHolders, useMembers, usePositions, useValueOptions, valueLabel, type RequestKind } from './request-kinds';
import { useSend, type Call } from './send';

export type FooterState = { formId: string; disabled: boolean; pending: boolean; label: string; danger: boolean };

function Pick({ label, options, loading, value, onChange, optional = false, waitingFor }: { label: string; options: Option[]; loading: boolean; value: string; onChange: (value: string) => void; optional?: boolean; waitingFor?: string }) {
    const id = useId();
    return <div className="cf"><label htmlFor={id}>{label}{optional ? <> <span className="nt2">optional</span></> : null}</label>
        <Combobox id={id} label={label} className="dsel" listClassName="cmdreq-options" value={value} placeholder={waitingFor ? `Select a ${waitingFor} first` : 'Select'} disabled={!!waitingFor} options={options} loading={loading} onChange={onChange} />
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
    const { holders, checks: holderChecks } = useHolders(kind);
    const { pending, send } = useSend(onDone);
    const targets = multi ? recipients : recipient ? [recipient] : [];
    const needsValue = kind !== 'discharge' && kind !== 'medic';
    const choices: Option[] = multi ? blockHeld(kind, values.options, recipients, members.options, holders) : values.options;
    const chosen = choices.find(option => option.value === value);
    const allowed = !chosen?.blocked && !positions.find(option => option.value === secondary)?.blocked;
    const checks = [members.check, ...values.checks, ...holderChecks];
    const loadingMembers = optionsLoading([members.check]);
    const loadingValues = optionsLoading([...values.checks, ...holderChecks]);
    const waitingForRecipient = !targets.length ? 'recipient' : undefined;
    const ready = optionsReady(checks) && targets.length > 0 && allowed && (!needsValue || !!value) && (kind !== 'position' || !!secondary) && !!reason.trim();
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
    const pickRecipients = (next: string[]) => { setRecipients(next); if (!next.length) setValue(''); };
    const pickRecipient = (next: string) => { setRecipient(next); setValue(''); setSecondary(''); };
    const label = kind === 'discharge' ? 'Submit discharge request' : targets.length > 1 ? `Submit ${targets.length} requests` : 'Submit request';
    return <>
        <form id={formId} className="frm" onSubmit={submit} aria-label={kind}>
            {multi ? <ChipPicker label="Recipients" placeholder="Add recipient" options={blockHolders(kind, members.options, value, holders)} loading={loadingMembers} value={recipients} onChange={pickRecipients} /> : <Pick label="Recipient" options={members.options} loading={loadingMembers} value={recipient} onChange={pickRecipient} />}
            {kind !== 'discharge' ? <Pick label={valueLabel[kind]!} options={choices} loading={loadingValues} value={value} optional={kind === 'medic' && !choices[0]?.blocked} waitingFor={waitingForRecipient} onChange={next => { setValue(next); setSecondary(''); }} /> : null}
            {kind === 'position' ? <Pick label="Position" options={positions} loading={loadingValues} value={secondary} waitingFor={waitingForRecipient ?? (value ? undefined : 'unit')} onChange={setSecondary} /> : null}
            <OptionsStatus checks={checks} />
            <div className="cf"><label htmlFor={`${formId}-reason`}>Reason</label><textarea id={`${formId}-reason`} className="rsx" placeholder="Why is this needed?" value={reason} onChange={event => setReason(event.target.value)} /></div>
        </form>
        {footer({ formId, disabled: !ready || pending, pending, label, danger: kind === 'discharge' })}
    </>;
}
