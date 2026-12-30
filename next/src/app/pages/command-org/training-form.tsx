import { BusyButton } from '../../../ui/busy-button';
import { Fragment, useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '../../../ui/button';
import type { ApiClient } from '../../../core/api';
import { Sheet } from './sheet';
import type { Training } from './types';
import { checkFailure, checkReady, useCheck } from './use-check';

export type TrainingDraft = { name: string; shortName: string; teamspeakGroup: string };
export const emptyTraining: TrainingDraft = { name: '', shortName: '', teamspeakGroup: '' };

const fields: [keyof TrainingDraft, string, string][] = [['name', 'Training', 'That name is already in use'], ['shortName', 'Short name', 'That short name is already in use'], ['teamspeakGroup', 'TeamSpeak', 'That ID is already in use']];

const sheetLabels: Record<keyof TrainingDraft, string> = { name: 'Name', shortName: 'Short name', teamspeakGroup: 'TeamSpeak group ID' };

const unique = (ignoreId?: string) => (api: ApiClient, value: string) => api.request<boolean>('GET', `/trainings/check-unique?check=${encodeURIComponent(value)}${ignoreId ? `&ignoreId=${ignoreId}` : ''}`);

export function useTrainingDraft(initial: TrainingDraft, editing?: Training) {
    const [draft, setDraft] = useState(initial);
    const checks = {
        name: useCheck(draft.name, draft.name !== initial.name, unique(editing?.id)),
        shortName: useCheck(draft.shortName, draft.shortName !== initial.shortName, unique(editing?.id)),
        teamspeakGroup: useCheck(draft.teamspeakGroup, draft.teamspeakGroup !== initial.teamspeakGroup, unique(editing?.id))
    };
    const errors = Object.fromEntries(fields.map(([field, , message]) => [field, checkFailure(checks[field]) ?? (checks[field].status === 'success' && checks[field].value === false ? message : null)])) as Record<keyof TrainingDraft, ReactNode>;
    const valid = Boolean(draft.name.trim()) && JSON.stringify(draft) !== JSON.stringify(initial) && fields.every(([field]) => checkReady(checks[field]) && !errors[field]);
    const update = (field: keyof TrainingDraft, value: string) => setDraft(current => ({ ...current, [field]: value }));
    return { draft, update, errors, valid };
}

export function TrainingRowForm({ initial, editing, columns, pending, spin, onSubmit, onCancel }: { initial: TrainingDraft; editing?: Training; columns: string; pending: boolean; spin: boolean; onSubmit: (draft: TrainingDraft) => void; onCancel: () => void }) {
    const { draft, update, errors, valid } = useTrainingDraft(initial, editing);
    const submit = (event: FormEvent) => { event.preventDefault(); if (valid && !pending) onSubmit(draft); };
    return <form className="kr add top" style={{ gridTemplateColumns: columns }} onSubmit={submit} aria-label={editing ? `Edit ${editing.name}` : 'New training'} onKeyDown={event => { if (event.key === 'Escape') onCancel(); }}>
        {fields.map(([field, label], index) => {
            const error = errors[field];
            const input = <span className={`ki${error ? ' bad' : index === 0 ? ' on' : ''}${!editing && !draft[field] ? ' ph' : ''}`}><span><input aria-label={label} aria-invalid={error ? true : undefined} placeholder={editing ? undefined : label} value={draft[field]} autoFocus={index === 0} onChange={event => update(field, event.target.value)} /></span></span>;
            return error ? <span className="kib" key={field}>{input}<span className="ferr" role="alert"><i className="mi">error_outline</i>{error}</span></span> : <span key={field} style={{ display: 'contents' }}>{input}</span>;
        })}
        <span className="ac wd ctl"><Button busy={pending} spin={spin} type="submit" disabled={!valid}>{editing ? 'Save' : 'Add'}</Button><Button type="button" variant="quiet" onClick={onCancel}>Cancel</Button></span>
    </form>;
}

export function TrainingSheet({ initial, editing, subtitle, pending, spin, onSubmit, onCancel, onDelete, children }: { initial: TrainingDraft; editing?: Training; subtitle?: string; pending: boolean; spin: boolean; onSubmit: (draft: TrainingDraft) => void; onCancel: () => void; onDelete?: () => void; children?: ReactNode }) {
    const { draft, update, errors, valid } = useTrainingDraft(initial, editing);
    return <Sheet title={editing ? 'Training' : 'New training'} onBack={onCancel} footer={<><BusyButton busy={pending} spin={spin} type="button" className={`gd wide${valid ? '' : ' off'}`} disabled={!valid} onClick={() => onSubmit(draft)}>{editing ? 'Save' : 'Add training'}</BusyButton><button type="button" className="gb wide" onClick={onCancel}>Cancel</button></>}>
        <div className="u7q"><div className="u7p"><div className="r7h"><b>{editing ? editing.name : 'New training'}</b>{subtitle ? <small>{subtitle}</small> : null}</div>
            <div style={{ marginTop: 16 }}><div className="u7g">{fields.map(([field], index) => <Fragment key={field}>{field === 'teamspeakGroup' ? children : null}<div className="cf"><label htmlFor={`training-${field}`}>{sheetLabels[field]}</label><div className={`inp2${errors[field] ? ' er' : ''}`}><input id={`training-${field}`} value={draft[field]} placeholder={editing ? undefined : index === 0 ? 'Required' : 'Optional'} aria-invalid={errors[field] ? true : undefined} onChange={event => update(field, event.target.value)} /></div>{errors[field] ? <span className="u7e" role="alert">{errors[field]}</span> : null}</div></Fragment>)}</div></div>
        </div>{onDelete ? <div style={{ marginTop: 18 }}><button type="button" className="gx" onClick={onDelete}><i className="mi">delete_outline</i>Delete training</button></div> : null}</div>
    </Sheet>;
}
