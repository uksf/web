import { BusyButton } from '../../../ui/busy-button';
import { useEffect, useRef, useState } from 'react';
import type { ApiError } from '../../../core/api';
import { useCore } from '../../core-context';
import { useApiQuery } from '../../query';
import { PageFailed, PageLoading } from '../../states';
import { AdminPage } from './admin-layout';
import { dayDate } from './format';
import '../../../ui/admin-tools.css';

type Latest = { latestBuild: string; latestUpdate: string };
type Current = { currentBuild: string; currentUpdated: string };
type Installed = { installedVersion: string; installedLastModified: string };
type Update = { newVersion: string; updateOutput: string };
type GameServers = { servers: { name: string; status?: { running?: boolean } }[] };

function useShift() {
    const [shift, setShift] = useState(false);
    useEffect(() => {
        const key = (event: KeyboardEvent) => setShift(event.shiftKey);
        window.addEventListener('keydown', key);
        window.addEventListener('keyup', key);
        return () => { window.removeEventListener('keydown', key); window.removeEventListener('keyup', key); };
    }, []);
    return shift;
}

const listNames = (names: string[]) => names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];

function useFreshSuccess(query: { isSuccess: boolean; fetchStatus: string }) {
    const state = useRef({ fetching: false, settled: false });
    if (query.fetchStatus === 'fetching') state.current = { fetching: true, settled: false };
    else if (query.fetchStatus === 'paused') state.current = { fetching: false, settled: false };
    else if (state.current.fetching && query.isSuccess && query.fetchStatus === 'idle') state.current = { fetching: true, settled: true };
    return state.current.settled;
}

export function ServersPage() {
    const { api, messages } = useCore();
    const updating = useApiQuery<boolean>('/servers/infrastructure/isUpdating', { staleTime: 0, refetchInterval: query => query.state.data ? 2000 : false });
    const latest = useApiQuery<Latest>('/servers/infrastructure/latest', { staleTime: 0 });
    const current = useApiQuery<Current>('/servers/infrastructure/current', { staleTime: 0 });
    const installed = useApiQuery<Installed>('/servers/infrastructure/installed', { staleTime: 0 });
    const gameServers = useApiQuery<GameServers>('/gameservers', { staleTime: 0 });
    const forced = useShift();
    const [pending, setPending] = useState(false);
    const updatingReady = useFreshSuccess(updating);
    const gamesReady = useFreshSuccess(gameServers);
    const queries = [latest, current, installed, updating, gameServers];
    const reload = () => Promise.all(queries.map(query => query.refetch()));
    if (queries.some(query => query.isPending)) return <AdminPage tab="Arma server"><div className="pn st"><PageLoading shape="lines" /></div></AdminPage>;
    const failed = queries.find(query => query.isError);
    if (failed || !latest.data || !current.data || !installed.data) return <AdminPage tab="Arma server"><PageFailed title="The server status did not load" detail={failed?.error?.error} onRetry={reload} /></AdminPage>;
    const buildOk = latest.data.latestBuild === current.data.currentBuild;
    const dateOk = new Date(current.data.currentUpdated) >= new Date(latest.data.latestUpdate);
    const required = !buildOk || !dateOk || installed.data.installedVersion === '0';
    const running = (gameServers.data?.servers ?? []).filter(server => server.status?.running).map(server => server.name);
    const busy = pending || !!updating.data;
    const blocked = running.length > 0;
    const enabled = !busy && !blocked && updatingReady && gamesReady && (required || forced);
    const tone = (ok: boolean) => ok ? 'ok' : 'bad';
    const update = () => {
        if (!enabled) return;
        const before = installed.data?.installedVersion;
        setPending(true);
        api.request<Update>('GET', '/servers/infrastructure/update').then(result => { setPending(false); messages.done('Arma server updated', { body: `From ${before} to ${result.newVersion}`, detail: result.updateOutput }); reload(); }, (error: ApiError) => { setPending(false); messages.failed(error.error); reload(); });
    };
    const button = <BusyButton busy={busy} type="button" className={blocked ? 'gd off' : 'gd'} disabled={!enabled} onClick={update}>{busy ? 'Updating…' : forced && !required ? 'Force update' : 'Update'}</BusyButton>;
    return <AdminPage tab="Arma server"><div className="pn st">
        <div className={`sth ${tone(!required)}`}><i className="mi">{required ? 'error' : 'check_circle'}</i><div><b>{required ? 'Update needed' : 'Up to date'}</b><small>{required ? 'A newer Arma 3 server build is available' : 'The installed server build is the latest release'}</small></div></div>
        <div className="cmp"><span className="h" /><span className="h">Installed</span><span /><span className="h">Latest</span><span className="l">Build ID</span><span className={`mono ${tone(buildOk)}`}>{current.data.currentBuild}</span><i className="mi">chevron_right</i><span className="mono" style={{ color: '#f5f0e6' }}>{latest.data.latestBuild}</span><span className="l">Update date</span><span className={tone(dateOk)}>{dayDate(current.data.currentUpdated)}</span><i className="mi">chevron_right</i><span>{dayDate(latest.data.latestUpdate)}</span><span className="l">Arma version</span><span>{installed.data.installedVersion}</span><span /><span /></div>
        {blocked ? <div className="upd9">{button}<small>{`Stop every server first. ${running.length} ${running.length === 1 ? 'server is' : 'servers are'} running: ${listNames(running)}`}<br />Update installs the new build for every environment</small></div> : required ? <div className="upd9">{button}<small>Update installs the new build for every environment</small></div> : <div className="upd9">{button}</div>}
    </div></AdminPage>;
}
