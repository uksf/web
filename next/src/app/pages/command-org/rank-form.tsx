import { BusyButton } from '../../../ui/busy-button';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '../../../ui/button';
import type { ApiClient } from '../../../core/api';
import type { Rank } from './types';
import { Sheet } from './sheet';
import { checkFailure, checkReady, useCheck } from './use-check';

export type RankDraft = { name: string; abbreviation: string; teamspeakGroup: string; discordRoleId: string };
export type RankFormMode = 'add' | 'insert' | 'edit';

export const emptyRank: RankDraft = { name: '', abbreviation: '', teamspeakGroup: '', discordRoleId: '' };

const checkRank = (body: Partial<Rank>) => (api: ApiClient, value: string) => api.request<Rank | null>('POST', `/ranks/${encodeURIComponent(value)}`, body);

export function useRankDraft(initial: RankDraft, editing?: Rank) {
    const [draft, setDraft] = useState(initial);
    const body = editing ?? {};
    const nameTaken = useCheck(draft.name, draft.name !== initial.name, checkRank(body));
    const groupTaken = useCheck(draft.teamspeakGroup, draft.teamspeakGroup !== initial.teamspeakGroup, checkRank(body));
    const errors = {
        name: checkFailure(nameTaken) ?? (nameTaken.status === 'success' && nameTaken.value ? 'That name is already in use' : null),
        teamspeakGroup: checkFailure(groupTaken) ?? (groupTaken.status === 'success' && groupTaken.value ? `${groupTaken.value.name} uses ID ${draft.teamspeakGroup.trim()}` : null)
    };
    const filled = Boolean(draft.name.trim() && draft.abbreviation.trim());
    const changed = JSON.stringify(draft) !== JSON.stringify(initial);
    const valid = filled && changed && checkReady(nameTaken) && checkReady(groupTaken) && !errors.name && !errors.teamspeakGroup;
    const update = (field: keyof RankDraft, value: string) => setDraft(current => ({ ...current, [field]: value }));
    return { draft, update, errors, valid };
}

function Cell({ label, value, error, placeholder, focus, onChange }: { label: string; value: string; error?: ReactNode; placeholder?: string; focus?: boolean; onChange: (value: string) => void }) {
    const input = <span className={`ki${error ? ' bad' : focus ? ' on' : ''}${placeholder && !value ? ' ph' : ''}`}><span><input aria-label={label} aria-invalid={error ? true : undefined} placeholder={placeholder} value={value} autoFocus={focus} onChange={event => onChange(event.target.value)} /></span></span>;
    if (!error) return input;
    return <span className="kib">{input}<span className="ferr" role="alert"><i className="mi">error_outline</i>{error}</span></span>;
}

export function RankRowForm({ initial, editing, columns, mode, pending, spin, onSubmit, onCancel }: { initial: RankDraft; editing?: Rank; columns: string; mode: RankFormMode; pending: boolean; spin: boolean; onSubmit: (draft: RankDraft) => void; onCancel: () => void }) {
    const { draft, update, errors, valid } = useRankDraft(initial, editing);
    const submit = (event: FormEvent) => { event.preventDefault(); if (valid && !pending) onSubmit(draft); };
    const placeholders = mode === 'add';
    return <form className="kr add top" style={{ gridTemplateColumns: columns }} onSubmit={submit} aria-label={mode === 'edit' ? `Edit ${initial.name}` : 'New rank'} onKeyDown={event => { if (event.key === 'Escape') onCancel(); }}>
        <i className="mi">{mode === 'edit' ? 'drag_indicator' : 'add'}</i>
        <Cell label="Name" value={draft.name} error={errors.name} focus placeholder={placeholders ? 'Name' : undefined} onChange={value => update('name', value)} />
        <Cell label="Abbreviation" value={draft.abbreviation} placeholder={placeholders ? 'Abbreviation' : undefined} onChange={value => update('abbreviation', value)} />
        <Cell label="TeamSpeak group" value={draft.teamspeakGroup} error={errors.teamspeakGroup} placeholder={placeholders ? 'TeamSpeak group' : undefined} onChange={value => update('teamspeakGroup', value)} />
        <Cell label="Discord role ID" value={draft.discordRoleId} placeholder={placeholders ? 'Discord role ID' : undefined} onChange={value => update('discordRoleId', value)} />
        <span className="ac wd ctl">
            <Button busy={pending} spin={spin} type="submit" disabled={!valid}>{mode === 'edit' ? 'Save' : 'Add'}</Button>
            <Button type="button" variant="quiet" onClick={onCancel}>Cancel</Button>
        </span>
    </form>;
}

export function RankSheet({ initial, editing, subtitle, pending, spin, onSubmit, onCancel, onDelete }: { initial: RankDraft; editing?: Rank; subtitle?: string; pending: boolean; spin: boolean; onSubmit: (draft: RankDraft) => void; onCancel: () => void; onDelete?: () => void }) {
    const { draft, update, errors, valid } = useRankDraft(initial, editing);
    const fields: [keyof RankDraft, string, boolean][] = [['name', 'Name', true], ['abbreviation', 'Abbreviation', true], ['teamspeakGroup', 'TeamSpeak group ID', false], ['discordRoleId', 'Discord role ID', false]];
    return <Sheet title={editing ? 'Rank' : 'New rank'} onBack={onCancel} footer={<><BusyButton busy={pending} spin={spin} type="button" className={`gd wide${valid ? '' : ' off'}`} disabled={!valid} onClick={() => onSubmit(draft)}>{editing ? 'Save' : 'Add rank'}</BusyButton><button type="button" className="gb wide" onClick={onCancel}>Cancel</button></>}>
        <div className="u7q"><div className="u7p">
            <div className="r7h"><b>{editing ? editing.name : 'New rank'}</b>{subtitle ? <small>{subtitle}</small> : null}</div>
            <div style={{ marginTop: 16 }}><div className="u7g">{fields.map(([field, label, required]) => {
                const error = field === 'name' || field === 'teamspeakGroup' ? errors[field] : null;
                return <div className="cf" key={field}><label htmlFor={`rank-${field}`}>{label}</label><div className={`inp2${error ? ' er' : ''}`}><input id={`rank-${field}`} value={draft[field]} placeholder={editing ? undefined : required ? 'Required' : 'Optional'} aria-invalid={error ? true : undefined} onChange={event => update(field, event.target.value)} /></div>{error ? <span className="u7e" role="alert">{error}</span> : null}</div>;
            })}</div></div>
        </div>{onDelete ? <div style={{ marginTop: 18 }}><button type="button" className="gx" onClick={onDelete}><i className="mi">delete_outline</i>Delete rank</button></div> : null}</div>
    </Sheet>;
}
