import { RetryButton } from '../../../ui/retry-button';
import { Fragment, useState, type CSSProperties, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { useApiQuery } from '../../query';
import { ChipPicker } from './chip-picker';
import { OptionsStatus, optionsLoading, optionsReady } from './options-status';
import type { FooterState } from './request-form';
import { useMembers } from './request-kinds';
import { useSend, type Call } from './send';

type Training = { id: string; name: string };
type Cell = { member: string; training: string };

const heldPath = (members: string[]) => members.length ? `/accounts/training?${new URLSearchParams(members.map(id => ['ids', id]))}` : null;

function Grid({ members, trainings, labels, fixed, chosen, onToggle, remove, held }: { held: Record<string, string[]> | null; members: string[]; trainings: string[]; labels: Record<string, string>; fixed: (cell: Cell) => boolean; chosen: (cell: Cell) => boolean; onToggle: (cell: Cell) => void; remove: boolean }) {
    const key = (event: KeyboardEvent<HTMLSpanElement>, cell: Cell) => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); onToggle(cell); } };
    return <div className="grd-scroll" tabIndex={0} role="region" aria-label="Scroll training records"><div className="grd" role="group" aria-label={held ? 'Training records' : 'Loading training records'} aria-busy={!held} style={{ '--cols': trainings.length } as CSSProperties}>
        <span className="gh">Member</span>{trainings.map(training => <span className="gh c" key={training}>{labels[training]}</span>)}
        {members.map(member => <Fragment key={member}><span>{labels[member]}</span>{trainings.map(training => {
            const cell = { member, training };
            if (!held) return <span className="c" key={training}><span className="wait" /></span>;
            if (fixed(cell)) return <span className="c" key={training}><span className="has">{remove ? 'Not held' : 'Has it'}</span></span>;
            const on = chosen(cell);
            return <span className="c" key={training}><span className={`cbx${on ? ' on' : ''}`} role="checkbox" aria-label={`${labels[member]}: ${labels[training]}`} aria-checked={on} tabIndex={0} onClick={() => onToggle(cell)} onKeyDown={event => key(event, cell)}>{on ? <i className="mi" aria-hidden="true">check</i> : null}</span></span>;
        })}</Fragment>)}
    </div></div>;
}

function calls(cells: Cell[], remove: boolean): Call[] {
    const byMember = new Map<string, string[]>();
    for (const cell of cells) byMember.set(cell.member, [...(byMember.get(cell.member) ?? []), cell.training]);
    const groups = new Map<string, { accountIds: string[]; trainingIds: string[] }>();
    for (const [member, trainingIds] of byMember) {
        const signature = trainingIds.join('|');
        const group = groups.get(signature) ?? { accountIds: [], trainingIds };
        group.accountIds.push(member);
        groups.set(signature, group);
    }
    return [...groups.values()].map(group => ['PATCH', '/accounts/training', { ...group, remove }]);
}

export function TrainingForm({ memberIds, onDone, footer, phone }: { memberIds: string[]; onDone: () => void; footer: (state: FooterState) => ReactNode; phone: boolean }) {
    const [members, setMembers] = useState(memberIds);
    const [trainings, setTrainings] = useState<string[]>([]);
    const [remove, setRemove] = useState(false);
    const [excluded, setExcluded] = useState<string[]>([]);
    const memberOptions = useMembers();
    const trainingQuery = useApiQuery<Training[]>('/trainings');
    const trainingOptions = (trainingQuery.data ?? []).map(training => ({ value: training.id, label: training.name }));
    const checks = [{ ...memberOptions.check, name: 'Members' }, { name: 'Training', query: trainingQuery }];
    const heldQuery = useApiQuery<{ id: string; trainings: string[] }[]>(heldPath(members.length <= 200 ? members : []), { placeholderData: keepPreviousData });
    const held = Object.fromEntries((heldQuery.data ?? []).map(account => [account.id, account.trainings]));
    const complete = members.every(member => Object.hasOwn(held, member));
    const ready = optionsReady(checks) && members.length > 0 && members.length <= 200 && heldQuery.isSuccess && !heldQuery.isFetching && complete;
    const heldKnown = members.length > 0 && heldQuery.isSuccess && complete;
    const unusable = (training: string) => heldKnown && members.every(member => (held[member] ?? []).includes(training) !== remove);
    const trainingChoices = trainingOptions.map(option => unusable(option.value) ? { ...option, blocked: remove ? 'Not held' : 'Already held' } : option);
    const checkingHeld = members.length > 0 && members.length <= 200 && heldQuery.isFetching;
    const heldFailed = members.length > 0 && members.length <= 200 && !heldQuery.isFetching && (heldQuery.isError || (heldQuery.isSuccess && !complete));
    const { pending, send } = useSend(onDone);
    const labels = Object.fromEntries([...memberOptions.options, ...trainingOptions].map(option => [option.value, option.label]));
    const cellKey = (cell: Cell) => `${cell.member}:${cell.training}`;
    const fixed = (cell: Cell) => (held[cell.member] ?? []).includes(cell.training) !== remove;
    const chosen = (cell: Cell) => !excluded.includes(cellKey(cell));
    const toggle = (cell: Cell) => setExcluded(current => current.includes(cellKey(cell)) ? current.filter(item => item !== cellKey(cell)) : [...current, cellKey(cell)]);
    const cells = members.flatMap(member => trainings.map(training => ({ member, training }))).filter(cell => !fixed(cell) && chosen(cell));
    const formId = 'cmdreq-form-training';
    const submit = async (event: FormEvent) => {
        event.preventDefault();
        if (!ready || !cells.length || pending) return;
        const batch = calls(cells, remove);
        const failed = await send(batch);
        if (!failed.length) return;
        const keep = new Set(failed.flatMap(index => (batch[index][2] as { accountIds: string[] }).accountIds));
        setMembers(current => current.filter(member => keep.has(member)));
    };
    const grid = members.length > (phone ? 0 : 1) && trainings.length > 0;
    return <>
        <form id={formId} className="frm" onSubmit={submit} aria-label="Update training">
            <ChipPicker label="Members" placeholder="Add member" options={memberOptions.options} loading={optionsLoading([memberOptions.check])} value={members} onChange={setMembers} />
            <div className="seg3" role="radiogroup" aria-label="Action">{[false, true].map(value => <button type="button" role="radio" aria-checked={remove === value} key={String(value)} className={remove === value ? 'on' : undefined} onClick={() => setRemove(value)}>{value ? 'Remove' : 'Add'}</button>)}</div>
            <ChipPicker label="Training" disabled={!members.length} placeholder={members.length ? 'Add training' : 'Select a member first'} options={trainingChoices} loading={trainingQuery.isFetching} value={trainings} onChange={setTrainings} />
            <OptionsStatus checks={checks} />
            {members.length > 200 ? <p role="alert">Select at most 200 members for a training update</p> : null}
            {checkingHeld ? <span className="sr" role="status">Loading held training</span> : null}
            {heldFailed ? <div role="alert">Held training did not load: {heldQuery.isError ? <span data-feedback-secret>{heldQuery.error.error || 'Request failed'}</span> : 'Response omitted selected members'} <RetryButton className="gb" onRetry={() => heldQuery.refetch()}>Retry held training</RetryButton></div> : null}
            {grid && (ready || checkingHeld) ? <Grid held={ready ? held : null} members={members} trainings={trainings} labels={labels} fixed={fixed} chosen={chosen} onToggle={toggle} remove={remove} /> : null}
        </form>
        {footer({ formId, disabled: !ready || !cells.length || pending, pending, label: `${remove ? 'Remove' : 'Add'} ${cells.length} training record${cells.length === 1 ? '' : 's'}`, danger: false })}
    </>;
}
