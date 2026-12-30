import { BusyButton } from '../../../ui/busy-button';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { RunningDots } from '../../../ui/running-dots';
import { Select } from '../../../ui/select';
import { useAuth, useAuthState } from '../../../core/auth-context';
import { isAbort } from '../../../core/auth';
import type { ApiError } from '../../../core/api';
import { useCore } from '../../core-context';
import { askAdmin, serverSaid, useRetry } from '../../messages';
import { useApiQuery } from '../../query';
import { AdminDialog, type Confirm } from './admin-dialog';
import { AdminPage } from './admin-layout';
import '../../../ui/admin-tools.css';

type Tool = { name: string; detail: string; method: string; path: string; message?: (response: unknown) => { title: string; body: string }; failed?: { title: string; body?: string }; confirm?: Omit<Confirm, 'onConfirm'> };

const refused = (error: ApiError) => error.statusCode >= 400 && error.statusCode < 500;
const text = (response: unknown) => (typeof response === 'string' ? response : JSON.stringify(response)).split('\n').join(', ');

const groups: [icon: string, title: string, tools: Tool[], disabled?: boolean][] = [
    ['storage', 'Data', [
        { name: 'Invalidate Data Caches', detail: 'Reloads cached data from the database', method: 'GET', path: '/data/invalidate' },
        { name: 'Trigger Data Export', detail: 'Starts an export and shows its run ID', method: 'POST', path: '/modpack/gamedata/export', message: response => { const run = response as { runId: string; version: string }; return { title: 'Data export started', body: `Version ${run.version}, run ${run.runId}` }; }, failed: { title: 'The data export did not start' } }
    ]],
    ['forum', 'Discord', [
        { name: 'Get Discord Roles', detail: 'Shows the server roles in a dialog', method: 'GET', path: '/discord/roles', message: response => ({ title: 'Discord roles', body: text(response) }), failed: { title: 'Discord roles did not load', body: 'If it fails again, check the bot' } },
        { name: 'Update Discord Users', detail: 'Syncs member roles and names to Discord', method: 'GET', path: '/discord/updateuserroles' },
        { name: 'Delete Discord Github Issue Command', detail: 'Removes the issue slash command', method: 'DELETE', path: '/discord/commands/newGithubIssue' }
    ]],
    ['headset_mic', 'TeamSpeak', [{ name: 'Reload TeamSpeak', detail: 'Reloads the TeamSpeak connection', method: 'GET', path: '/teamspeak/reload' }]],
    ['build', 'Builds', [{ name: 'Emergency Cleanup Stuck Builds', detail: 'Ends builds that stopped responding', method: 'POST', path: '/modpack/builds/emergency-cleanup', message: response => ({ title: 'Emergency cleanup finished', body: (response as { message: string }).message.replace(/^Emergency cleanup completed\. /, '') }), failed: { title: 'Emergency cleanup did not finish', body: 'If it fails again, check the server logs' }, confirm: { title: 'Run Emergency Cleanup Stuck Builds', body: 'Ends every build that stopped responding. A build that is still slow is ended too', action: 'Run cleanup' } }]],
    ['bug_report', 'Debug', [{ name: 'Test Notification', detail: 'Development builds only', method: 'GET', path: '/debug/notifications-test' }], true]
];

type Account = { id: string; displayName: string };

function Impersonate() {
    const auth = useAuth();
    const client = useQueryClient();
    const navigate = useNavigate();
    const { messages } = useCore();
    const accounts = useApiQuery<Account[]>('/accounts/active');
    const [account, setAccount] = useState('');
    const [pending, setPending] = useState(false);
    const turn = useRef(new AbortController());
    useEffect(() => () => turn.current.abort(), []);
    const options = (accounts.data ?? []).map(item => ({ value: item.id, label: item.displayName }));
    const name = options.find(option => option.value === account)?.label;
    const impersonate = () => {
        if (!account || pending) return;
        setPending(true);
        const signal = turn.current.signal;
        auth.impersonate(account, signal).then(() => {
            client.clear();
            navigate('/home');
        }, (error: ApiError) => {
            if (isAbort(error) || signal.aborted) return;
            messages.failed('Impersonation did not start', { body: serverSaid(error, askAdmin) });
        }).finally(() => setPending(false));
    };
    return <div className="pn imp"><div className="ar">Super admin only</div><b style={{ fontSize: 15 }}>Impersonate an account</b>{options.length
        ? <Select className="inp2" value={account || options[0].value} options={options} onChange={setAccount} label="Select account to impersonate">{name ? <span className="val">{name}</span> : <span className="ph">Select account to impersonate</span>}<span className="f" /><i className="mi">arrow_drop_down</i></Select>
        : <div className="inp2"><span className="ph">{accounts.isPending ? 'Loading accounts' : 'No accounts'}</span></div>}
        <div className="impa"><BusyButton busy={pending} type="button" className="gb" disabled={!account} onClick={impersonate}>Impersonate</BusyButton></div></div>;
}

export function ToolsPage() {
    const { api, messages } = useCore();
    const { account, permissions } = useAuthState();
    const [running, setRunning] = useState<string[]>([]);
    const [confirm, setConfirm] = useState<Confirm>();
    const retry = useRetry();
    const run = (tool: Tool) => {
        if (running.includes(tool.name)) return;
        const again = retry(() => start(tool));
        setRunning(current => [...current, tool.name]);
        const done = () => setRunning(current => current.filter(name => name !== tool.name));
        api.request<unknown>(tool.method, tool.path, tool.method === 'POST' ? {} : undefined).then(
            response => { done(); if (!tool.message) return; const { title, body } = tool.message(response); messages.done(title, { body }); },
            (error: ApiError) => { done(); messages.failed(tool.failed?.title ?? `${tool.name} did not finish`, { body: serverSaid(error, tool.failed?.body ?? askAdmin), recovery: refused(error) ? undefined : again }); }
        );
    };
    const start = (tool: Tool) => tool.confirm ? setConfirm({ ...tool.confirm, onConfirm: () => run(tool) }) : run(tool);
    return <AdminPage tab="Tools" overlay={confirm ? <AdminDialog confirm={confirm} onClose={() => setConfirm(undefined)} /> : null}>
        <div className="uid">Your account ID <span className="mono">{account?.id}</span></div>
        <div className="tg">{groups.map(([icon, title, tools, disabled]) => <div className="pn tc" key={title}><h3><i className="mi">{icon}</i>{title}</h3>{tools.map(tool => <div className="lrow s74 tl" key={tool.name}><div className="f"><b>{tool.name}</b><small>{tool.detail}</small></div>{running.includes(tool.name)
            ? <><button type="button" className="gb run dis" aria-disabled="true" aria-label={`Running ${tool.name}`}>Running</button><RunningDots label={`${tool.name} running`} /></>
            : <button type="button" className="gb run" disabled={disabled} aria-label={`Run ${tool.name}`} onClick={() => start(tool)}><i className="mi">play_arrow</i>Run</button>}</div>)}</div>)}
            {permissions.includes('SUPERADMIN') ? <Impersonate /> : null}</div>
    </AdminPage>;
}
