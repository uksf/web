import { useState } from 'react';
import type { ApiError } from '../../../core/api';
import { useCore } from '../../core-context';
import { useApiQuery } from '../../query';
import { PageFailed, QueryView } from '../../states';
import { AdminDialog, type Confirm } from './admin-dialog';
import { AdminPage } from './admin-layout';
import { BackupTree, type TreeActions, type TreeNode } from './backup-tree';
import { BackupEntries, type BackupEntry } from './backup-entries';
import { longDate } from './format';
import '../../../ui/admin-backups.css';

export type BackupRun = { id: string; started: string; finished?: string; state: number; fileCount: number; archiveBytes: number; archiveName: string; driveFileId?: string; error?: string };

const running = 0;
const failed = 2;
const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toLocaleString('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} MB`;
const white = { color: '#f5f0e6' };

function Runs({ runs }: { runs: BackupRun[] }) {
    if (!runs.length) return <div className="pn lt rt"><div className="est"><i className="mi">history</i><b>No backup runs yet</b><span>Run backup now starts the first one</span></div></div>;
    return <div className="pn lt rt">{runs.map(run => <div className={run.state === failed ? 'rw fail tall' : 'rw'} key={run.id}>
        {run.state === running ? <span className="spin2" role="status" aria-label="Backup running" /> : <i className={run.state === failed ? 'mi bad' : 'mi ok'}>{run.state === failed ? 'error' : 'check_circle'}</i>}
        <span className="mono">{longDate(run.started)}</span><span className="mono" style={white}>{run.archiveName || 'Running…'}</span><span>{`${run.fileCount.toLocaleString('en-GB')} files`}</span><span>{megabytes(run.archiveBytes)}</span><i className="mi">{run.driveFileId ? 'cloud_done' : 'cloud_off'}</i>
        {run.state === failed && run.error ? <span className="er">{run.error}</span> : null}
    </div>)}</div>;
}

const windowsPath = (path: string) => path.includes('\\');
const samePath = (left: string, right: string) => {
    const win = windowsPath(left) || windowsPath(right);
    const normalize = (path: string) => (win ? path.toLowerCase() : path).replace(win ? /\\+$/ : /\/+$/, '');
    return normalize(left) === normalize(right);
};
const childOf = (parent: string, child: string) => {
    const win = windowsPath(parent) || windowsPath(child);
    const base = (win ? parent.toLowerCase() : parent).replace(win ? /\\+$/ : /\/+$/, '');
    const next = win ? child.toLowerCase() : child;
    return next.startsWith(`${base}${win ? '\\' : '/'}`);
};
const excludesPath = (entry: BackupEntry, rule: string, path: string) => {
    if (!/[\\/]/.test(rule) && /[*?]/.test(rule)) {
        const pattern = rule.split('').map(char => char === '*' ? '.*' : char === '?' ? '.' : char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('');
        const names = path.slice(entry.path.length).split(/[\\/]+/).filter(Boolean);
        return names.some(name => new RegExp(`^${pattern}$`, 'i').test(name));
    }
    return samePath(rule, path) || childOf(rule, path);
};
const covered = (entry: BackupEntry, path: string) => entry.enabled && (samePath(entry.path, path) || entry.recursive && childOf(entry.path, path) && !entry.excludes.some(rule => excludesPath(entry, rule, path)));

function Backups({ entries, refetch }: { entries: BackupEntry[]; refetch: () => void }) {
    const { api, messages } = useCore();
    const [confirm, setConfirm] = useState<Confirm>();
    const [starting, setStarting] = useState(false);
    const runsQuery = useApiQuery<BackupRun[]>('/backups/runs', { refetchInterval: query => (query.state.data ?? []).some(run => run.state === running) || starting ? 5000 : false });
    const runs = runsQuery.data ?? [];
    const runsKnown = runsQuery.isSuccess;
    const active = starting || runs.some(run => run.state === running);
    const save = (request: Promise<unknown>) => request.then(refetch, (error: ApiError) => messages.show(error?.error || 'That change was rejected'));
    const remove = (targets: BackupEntry[], message: string) => setConfirm({ title: 'Stop backing up', body: message, action: 'Stop backing up', icon: 'delete', onConfirm: () => void Promise.all(targets.map(async entry => {
        try { await api.request('DELETE', `/backups/entries/${entry.id}`); return ''; }
        catch (error) { return `${entry.path}: ${(error as ApiError)?.error || 'could not be removed'}`; }
    })).then(results => {
        refetch();
        const failed = results.filter(Boolean);
        if (failed.length) setConfirm({ title: 'Some selections stayed', body: failed.join(' '), action: 'Close', icon: 'error', onConfirm: () => undefined });
    }) });
    const update = (entry: BackupEntry) => void save(api.request('PATCH', '/backups/entries', entry));
    const actions: TreeActions = {
        mode: path => entries.some(entry => entry.enabled && samePath(entry.path, path)) ? 'selected' : entries.some(entry => covered(entry, path)) ? 'inside' : 'free',
        include: (node: TreeNode) => {
            const owner = entries.find(entry => samePath(entry.path, node.path) || entry.recursive && childOf(entry.path, node.path));
            if (!owner) {
                void save(api.request('PUT', '/backups/entries', { path: node.path, entryType: node.isDirectory ? 0 : 1, recursive: true, includePatterns: [], excludes: [], enabled: true }));
                return;
            }
            const removed = owner.excludes.filter(rule => excludesPath(owner, rule, node.path));
            if (!removed.length && owner.enabled) { messages.show(`The selection for ${owner.path} already owns this path`); return; }
            const restore = () => update({ ...owner, enabled: true, excludes: owner.excludes.filter(rule => !removed.includes(rule)) });
            if (!owner.enabled || removed.some(rule => !samePath(rule, node.path))) {
                setConfirm({
                    title: 'Restore backup coverage', action: 'Restore', icon: 'backup', onConfirm: restore,
                    body: `Enabling ${owner.path}${removed.length ? ` and removing ${removed.join(', ')}` : ''} may also restore other paths. Continue?`
                });
            } else restore();
        },
        exclude: (node: TreeNode) => {
            const parent = entries.find(entry => entry.enabled && entry.recursive && childOf(entry.path, node.path) && !entry.excludes.some(rule => excludesPath(entry, rule, node.path)));
            if (parent) update({ ...parent, excludes: [...parent.excludes, node.path] });
        },
        deselect: (node: TreeNode) => {
            const affected = entries.filter(entry => samePath(entry.path, node.path) || childOf(node.path, entry.path));
            if (affected.length) remove(affected, affected.length === 1 ? `Stop backing up '${affected[0].path}'?` : `Stop backing up ${affected.length} selections under '${node.path}'?`);
        }
    };
    const runNow = () => setConfirm({ title: 'Run backup now', body: 'Run a backup now? This dumps mongo, builds the archive and uploads it.', action: 'Run backup', icon: 'backup', onConfirm: () => {
        setStarting(true);
        api.request('POST', '/backups/run', {}).then(
            () => { void runsQuery.refetch().then(() => setStarting(false)); },
            (error: ApiError) => { setStarting(false); messages.show(error?.error || 'Backup could not be started - check the logs'); void runsQuery.refetch(); }
        );
    } });
    return <>
        <div className="bh">{active ? <><button type="button" className="gd" disabled>Running…</button><span className="spin2" role="status" aria-label="Backup running" /></> : <button type="button" className="gd" disabled={!runsKnown} onClick={runNow}>Run backup now</button>}<button type="button" className="ib" aria-label="Refresh" onClick={() => { refetch(); void runsQuery.refetch(); }}><i className="mi">refresh</i></button></div>
        <div className="ar">Recent runs</div>{runsQuery.isPending ? <div className="pn lt rt"><div className="est"><span className="spin2" role="status" aria-label="Loading runs" /></div></div> : runsQuery.isError ? <PageFailed title="Backup runs did not load" detail={runsQuery.error?.error} onRetry={() => void runsQuery.refetch()} /> : <Runs runs={runs} />}
        <div className="ar">What is backed up</div>
        <div className="bc"><BackupTree actions={actions} /><BackupEntries entries={entries} onUpdate={update} onDelete={entry => remove([entry], `Stop backing up '${entry.path}'?`)} /></div>
        {confirm ? <AdminDialog confirm={confirm} onClose={() => setConfirm(undefined)} /> : null}
    </>;
}

export function BackupsPage() {
    const query = useApiQuery<BackupEntry[]>('/backups/entries');
    return <AdminPage tab="Backups" body="bk"><QueryView query={query} failed="Could not load the backup selection">{entries => <Backups entries={entries} refetch={() => void query.refetch()} />}</QueryView></AdminPage>;
}
