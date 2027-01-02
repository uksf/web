import { useRunning } from '../../../ui/use-running';
import { BusyButton } from '../../../ui/busy-button';
import { useEffect, useId, useState } from 'react';
import { Select } from '../../../ui/select';
import type { ApiError } from '../../../core/api';
import { useCore } from '../../core-context';
import { useApiMutation, useApiQuery, useSetApiData } from '../../query';
import { rows, words } from '../../skeleton';
import { QueryView } from '../../states';
import { AdminDialog, type Confirm } from './admin-dialog';
import { AdminPage, useLayout } from './admin-layout';
import '../../../ui/admin-variables.css';

export type VariableItem = { id?: string; key: string; item: unknown };

const display = (item: unknown) => typeof item === 'string' ? item : JSON.stringify(item);
const groupOf = (key: string) => key.split('_')[0];

function savedItem(original: unknown, text: string): unknown {
    if (text === display(original)) return original;
    if (typeof original === 'string') return text;
    return JSON.parse(text);
}

function useKeyTaken(key: string, attempt: number) {
    const { api } = useCore();
    const [state, setState] = useState<'idle' | 'checking' | 'free' | 'taken' | 'failed'>('idle');
    const [reason, setReason] = useState('');
    useEffect(() => {
        if (!key) { setState('idle'); setReason(''); return; }
        setState('checking');
        setReason('');
        let live = true;
        const run = () => void api.request<VariableItem | null>('POST', `/variables/${encodeURIComponent(key)}`, {}).then(
            found => { if (live) setState(found ? 'taken' : 'free'); },
            (error: { error?: string }) => { if (live) { setState('failed'); setReason(error?.error || 'The key check failed'); } }
        );
        if (attempt) { run(); return () => { live = false; }; }
        const timer = setTimeout(run, 200);
        return () => { live = false; clearTimeout(timer); };
    }, [key, attempt, api]);
    return { state, reason };
}

function Field({ label, value, onChange, error, secret }: { label: string; value: string; onChange: (value: string) => void; error?: string; secret?: boolean }) {
    const id = useId();
    return <div className="cf"><label htmlFor={id}>{label}</label><div className={error ? 'inp2 er' : 'inp2'}><input id={id} data-feedback-secret={secret} className={value ? 'val' : 'ph'} placeholder={label} value={value} onChange={event => onChange(event.target.value)} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} /></div>{error ? <span data-feedback-secret className="er3" id={`${id}-error`}>{error}</span> : null}</div>;
}

function AddForm() {
    const [key, setKey] = useState('');
    const [item, setItem] = useState('');
    const [attempt, setAttempt] = useState(0);
    const check = useKeyTaken(key.trim(), attempt);
    const add = useApiMutation<{ key: string; item: string }>('PUT', '/variables');
    const ready = !!key.trim() && !!item && check.state === 'free' && !add.isPending;
    const submit = () => {
        if (!ready) return;
        add.mutate({ key: key.trim(), item }, { onSuccess: () => { setKey(''); setItem(''); } });
    };
    return <form className="vf vs" onSubmit={event => { event.preventDefault(); submit(); }}><Field label="Key" value={key} onChange={setKey} error={check.state === 'taken' ? 'That key is already in use' : undefined} /><Field secret label="Item" value={item} onChange={setItem} error={add.error?.error} />{check.state === 'checking' ? <span role="status">Checking that key</span> : null}{check.state === 'failed' ? <p role="alert"><span data-feedback-secret>{check.reason}</span> <button type="button" onClick={() => setAttempt(value => value + 1)}>Retry</button></p> : null}<BusyButton busy={add.isPending} type="submit" className="gb" disabled={!ready}>Add variable</BusyButton></form>;
}

function Row({ variable, deleting, onSaved, onDelete }: { variable: VariableItem; deleting: boolean; onSaved: (list: VariableItem[]) => void; onDelete: () => void }) {
    const { messages } = useCore();
    const [editing, setEditing] = useState<string>();
    const edit = useApiMutation<VariableItem, VariableItem[]>('PATCH', '/variables');
    const save = () => {
        if (editing === undefined) return;
        let item: unknown;
        try { item = savedItem(variable.item, editing); } catch { messages.attention('Item is not valid JSON'); return; }
        edit.mutate({ key: variable.key, item }, { onSuccess: list => { setEditing(undefined); onSaved(list); }, onError: error => messages.failed(error.error || 'The variable was not saved') });
    };
    if (editing !== undefined) {
        return <form className="lrow s42 vr v3" onSubmit={event => { event.preventDefault(); save(); }}><span className="mono">{variable.key}</span><span className="inp2"><input data-feedback-secret className="val" aria-label={`Value of ${variable.key}`} value={editing} onChange={event => setEditing(event.target.value)} onKeyDown={event => { if (event.key === 'Escape') setEditing(undefined); }} /></span><span className="rwas"><BusyButton busy={edit.isPending} type="submit" className="rwa" disabled={!editing}>Save</BusyButton><button type="button" className="rwa" onClick={() => setEditing(undefined)}>Cancel</button></span></form>;
    }
    return <div className="lrow s42 vr v3"><span className="mono">{variable.key}</span><span data-feedback-secret className="v" title={display(variable.item)}>{display(variable.item)}</span><span className="rwas"><button type="button" className="rwa" aria-label={`Edit ${variable.key}`} onClick={() => setEditing(display(variable.item))}>Edit</button><BusyButton busy={deleting} type="button" className="rwa del" aria-label={`Delete ${variable.key}`} onClick={onDelete}>Delete</BusyButton></span></div>;
}

function Variables({ variables, refetch }: { variables: VariableItem[]; refetch: () => void }) {
    const layout = useLayout();
    const setData = useSetApiData();
    const groups = [...new Set(variables.map(variable => groupOf(variable.key)))].sort();
    const [picked, setPicked] = useState<string>();
    const [find, setFind] = useState('');
    const [confirm, setConfirm] = useState<Confirm>();
    const { track, running } = useRunning();
    const { messages } = useCore();
    const remove = useApiMutation<string, VariableItem[]>('DELETE', key => `/variables/${encodeURIComponent(key)}`);
    const group = picked && groups.includes(picked) ? picked : groups[0] ?? '';
    const needle = find.trim().toLowerCase();
    const rows = needle ? variables.filter(variable => `${variable.key} ${display(variable.item)}`.toLowerCase().includes(needle)) : variables.filter(variable => groupOf(variable.key) === group);
    const saved = (list: VariableItem[]) => setData<VariableItem[]>('/variables', () => list);
    const askDelete = (variable: VariableItem) => setConfirm({ title: `Delete the variable ${variable.key}?`, body: 'Anything that reads this variable stops working until you add it again', action: 'Delete variable', icon: 'delete_outline', onConfirm: () => void track(variable.key, remove.mutateAsync(variable.key)).then(saved, (error: ApiError) => messages.failed(error?.error || 'The variable was not deleted')) });
    return <>
        <div className="vfind"><div className="inp2"><i className="mi">search</i><input data-feedback-secret className={find ? 'val' : 'ph'} placeholder="Find a key or value" aria-label="Find a key or value" value={find} onChange={event => setFind(event.target.value)} /></div></div>
        <AddForm />
        <div className="v2">{layout === 'desk'
            ? <div className="pn gl list-rows">{groups.map(name => <button type="button" className={name === group && !needle ? 'lrow s42 on' : 'lrow s42'} aria-pressed={name === group && !needle} key={name} onClick={() => { setFind(''); setPicked(name); }}>{name}</button>)}</div>
            : groups.length ? <div className="pk8"><Select className="sel" value={group} options={groups} onChange={name => { setFind(''); setPicked(name); }} label="Group"><span className="lb">Group</span><b>{group}</b><span className="f" /><small>{`${variables.filter(variable => groupOf(variable.key) === group).length} variables`}</small><i className="mi">expand_more</i></Select></div> : null}
            <div className="pn lt"><div className="vg" data-feedback-secret={needle ? true : undefined}>{needle ? `Matching "${find.trim()}"` : group}</div>{rows.length ? rows.map(variable => <Row variable={variable} deleting={running(variable.key)} key={variable.key} onSaved={saved} onDelete={() => askDelete(variable)} />) : <div className="est"><i className="mi">search_off</i><b>No variables match</b></div>}</div></div>
        {confirm ? <AdminDialog confirm={confirm} onClose={() => setConfirm(undefined)} /> : null}
    </>;
}

const sampleVariables: VariableItem[] = rows(20, index => ({ key: `${words(8 + index % 10)}_${words(6, index)}`, item: words(14, index) }));

export function VariablesPage() {
    const query = useApiQuery<VariableItem[]>('/variables');
    return <AdminPage tab="Variables"><QueryView query={query} failed="The variables did not load" sample={sampleVariables}>{variables => <Variables variables={variables} refetch={() => void query.refetch()} />}</QueryView></AdminPage>;
}
