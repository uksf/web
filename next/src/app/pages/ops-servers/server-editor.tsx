import { BusyButton } from '../../../ui/busy-button';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useCore } from '../../core-context';
import { loadFailed, useApiMutation } from '../../query';
import { modSummary, ModsTable, Secret, Segments, type ModLoad } from './editor-fields';
import { blankDraft, draftOf, headlessCounts, loadsOf, missingFields, modsBody, settingsChanged, settingsOf, useAvailableMods, useTaken, type ServerDraft } from './server-form';
import { environments, serverState, type GameServer } from './servers-model';
import { StatePill, Switch } from './servers-list';
import { errorText } from './transfer';

type TextKey = 'name' | 'hostName' | 'port' | 'apiPort' | 'profileName';
export type EditorProps = { server?: GameServer; admin: boolean; canEditMods: boolean; phone: boolean; deleting: boolean; onDone: (id?: string) => void; onDelete: () => void };


export function ServerEditor({ server, admin, canEditMods, phone, deleting, onDone, onDelete }: EditorProps) {
    const { api, messages } = useCore();
    const [draft, setDraft] = useState<ServerDraft>(() => server ? draftOf(server) : blankDraft);
    const [baseline, setBaseline] = useState<ServerDraft>(() => server ? draftOf(server) : blankDraft);
    const [loads, setLoads] = useState<Record<string, ModLoad>>(() => server ? loadsOf(server) : {});
    const [touched, setTouched] = useState(false);
    const [saving, setSaving] = useState(false);
    const [failure, setFailure] = useState('');
    const [secretsFailed, setSecretsFailed] = useState(false);
    const editedSecrets = useRef({ password: false, adminPassword: false });
    const available = useAvailableMods(server);
    const add = useApiMutation<object>('PUT', '/gameservers');
    const edit = useApiMutation<object, boolean>('PATCH', '/gameservers');
    const setMods = useApiMutation<object>('POST', () => `/gameservers/${encodeURIComponent(server?.id ?? '')}/mods`);
    const typed = settingsOf(draft, server);
    const nameCheck = useTaken(draft.name, server?.name, server);
    const portCheck = useTaken(draft.apiPort, server ? String(server.apiPort) : undefined, server, typed ? String(typed.apiPort) : '');
    useEffect(() => {
        if (!server || !admin) return;
        let live = true;
        api.request<GameServer>('GET', `/gameservers/${encodeURIComponent(server.id)}`).then(loaded => {
            if (!live) return;
            const secrets = { password: loaded.password ?? '', adminPassword: loaded.adminPassword ?? '' };
            setBaseline(current => ({ ...current, ...secrets }));
            setDraft(current => ({
                ...current,
                password: editedSecrets.current.password ? current.password : secrets.password,
                adminPassword: editedSecrets.current.adminPassword ? current.adminPassword : secrets.adminPassword
            }));
            setSecretsFailed(false);
        }).catch(() => { if (live) setSecretsFailed(true); });
        return () => { live = false; };
    }, [admin, api, server]);
    const missing = missingFields(draft, typed, admin);
    const canSettings = admin;
    const envChanged = !!server && draft.environment !== server.environment;
    const modsChanged = !!server && JSON.stringify(loads) !== JSON.stringify(loadsOf(server));
    const changed = !server || settingsChanged(typed, baseline, server) || modsChanged;
    const valid = !canSettings || (!Object.keys(missing).length && ![nameCheck, portCheck].some(check => check.pending || check.taken || check.fault));
    const set = <K extends keyof ServerDraft>(key: K, value: ServerDraft[K]) => {
        if (key === 'password') editedSecrets.current.password = true;
        if (key === 'adminPassword') editedSecrets.current.adminPassword = true;
        setDraft(current => ({ ...current, [key]: value }));
        setTouched(true);
    };
    const save = async () => {
        if (!typed) return;
        setSaving(true);
        setFailure('');
        try {
            if (!server) {
                await add.mutateAsync(typed);
                onDone();
                return;
            }
            const updated = { ...server, ...typed };
            const reset = canSettings && settingsChanged(typed, baseline, server) ? await edit.mutateAsync(updated) : false;
            if (reset) messages.attention('Mods reset', { body: 'The server environment changed, so its selected mods were reset. Choose them again' });
            else if (canEditMods && modsChanged && available.data) await setMods.mutateAsync(modsBody(updated, available.data, loads));
            onDone(server.id);
        } catch (error) {
            setFailure(errorText(error, 'The server could not be saved'));
            setSaving(false);
        }
    };
    const error = (key: keyof ServerDraft) => {
        const check = key === 'name' ? nameCheck : key === 'apiPort' ? portCheck : undefined;
        const duplicate = key === 'name' ? 'That name is already in use' : 'That API port is already in use';
        const message = check?.fault || (check?.taken ? duplicate : touched && missing[key]);
        return message ? <small data-feedback-secret={check?.fault ? true : undefined} className="fe4">{message}</small> : null;
    };
    const field = (label: string, key: TextKey, wide = '') => {
        const numeric = key === 'port' || key === 'apiPort';
        return <div className={`sfx ${wide}`}>
            <label htmlFor={`ops-server-${key}`}>{label}</label>
            <input className="sin" id={`ops-server-${key}`} inputMode={numeric ? 'numeric' : undefined} value={draft[key]} disabled={!canSettings}
                onChange={event => set(key, numeric ? event.target.value.replace(/\D/g, '') : event.target.value)} />
            {error(key)}
        </div>;
    };
    const settings = <div className="sfg">
        {field('Name', 'name')}{field('Display name in the server browser', 'hostName', 'w2')}
        {field('Port', 'port')}{field('API port', 'apiPort')}
        <div className="sfx"><label>Headless clients</label><div className="segrow">
            <Segments label="Headless clients" options={headlessCounts} value={draft.numberHeadlessClients} disabled={!canSettings} onChange={value => set('numberHeadlessClients', value)} />
        </div></div>
        {field('Profile name', 'profileName')}
        {admin ? <><div className="sfx"><label htmlFor="ops-server-password">Server password</label>
            <Secret id="ops-server-password" label="Server password" value={draft.password} disabled={!canSettings} onChange={value => set('password', value)} />{error('password')}</div>
        <div className="sfx"><label htmlFor="ops-server-admin">Admin password</label>
            <Secret id="ops-server-admin" label="Admin password" value={draft.adminPassword} disabled={!canSettings} onChange={value => set('adminPassword', value)} />{error('adminPassword')}</div></> : null}
        <div className="sfx w3"><label>Environment</label><span className="envrow">
            <Segments label="Environment" options={[0, 1, 2]} names={environments} value={draft.environment} disabled={!canSettings} onChange={value => set('environment', value)} />
            <small>Changing the environment resets the mods</small></span></div>
        <div className="sfx w3"><label>Run alone</label><span className="swr">
            <Switch label="Run alone" on={draft.runAlone} disabled={!canSettings} onToggle={() => set('runAlone', !draft.runAlone)} />
            <small>During Main Ops, no other server runs while this one runs</small></span></div>
    </div>;
    const modsNote = !server ? 'Add the server, then edit it to choose its mods' : envChanged ? 'Save to load the mods for the new environment' : !canEditMods ? 'You cannot change the mods' : '';
    const modsHead = <div className="mh2"><h4>Mods</h4><small>{modsNote || modSummary(loads)}</small></div>;
    const modsTable: ReactNode = modsNote ? null : available.isPending ? <div className="ldg"><i className="mi spin">autorenew</i>Loading mods</div>
        : !available.data || loadFailed(available) ? <div className="ldg">The mods did not load</div>
        : <ModsTable mods={available.data} loads={loads} onChange={(path, load) => setLoads({ ...loads, [path]: load })} />;
    const blocked = saving || !valid || !changed;
    const saveButton = <BusyButton busy={saving} type="button" className={blocked && !saving ? 'b1 off' : 'b1'} disabled={blocked} onClick={() => void save()}>{server ? 'Save' : 'Add server'}</BusyButton>;
    const cancel = <button type="button" className="b2" onClick={() => onDone(server?.id)}>Cancel</button>;
    const title = server ? `Edit ${server.name}` : 'New server';
    const unloaded = secretsFailed && !baseline.password ? 'The saved passwords did not load. Close the editor and open it again' : '';
    const problem = failure || unloaded ? <div data-feedback-secret className="fe4" role="alert">{failure || unloaded}</div> : null;
    if (phone) return <div className="qo"><div className="ft4">{cancel}{saveButton}</div>
        <div className="pd4 ef" role="form" aria-label={title}><Link className="bk4" to="?"><i className="mi">arrow_back</i>Servers</Link>
        <div className="hd"><b>{server ? server.name : 'New server'}</b><span className="f" />{server ? <StatePill state={serverState(server)} /> : null}</div>
        {problem}<div className="mh2 one"><h4>Settings</h4></div>{settings}
        {modsHead}{modsTable ? <div className="mbox">{modsTable}</div> : null}</div></div>;
    const head = server
        ? <div className="hd"><b>{server.name}</b><StatePill state={serverState(server)} /><span className="f" />
            {admin ? <BusyButton busy={deleting} type="button" className="b2 warn" onClick={onDelete}><i className="mi">delete</i>Delete server</BusyButton> : null}{cancel}{saveButton}</div>
        : <div className="hd"><b>New server</b><span className="f" />{cancel}{saveButton}</div>;
    return <div className="pn sdt fill" role="form" aria-label={title}>{head}{problem}
        <div className="sedit"><div><div className="mh2 one"><h4>Settings</h4></div>{settings}</div>
        <div>{modsHead}{modsTable ? <div className="mbox">{modsTable}</div> : null}</div></div></div>;
}
