import { useState, type ReactNode } from 'react';
import { KillAllDialog } from './ops-servers-dialogs';
import { opsServersBoard, type OpsBoard } from './ops-servers-boards';
import { launchFailed, launchedWithWarning } from './ops-servers-fixture';
import { NpcsBody, type NpcActions, type NpcsView } from './ops-servers-npcs';
import { ServersBody, type ServerActions, type ServersView } from './ops-servers-page';
import { PhoneNpcsBody } from './ops-servers-npcs-phone';
import { PhoneServersBody } from './ops-servers-phone';
import { OpsServersFrame } from './ops-servers-shell';
import './ui/ops-servers-controls.css';

const views: Record<string, ServersView> = {
    'Ops-17-Servers': { view: 'list', detail: 'running' },
    'Ops-30-Servers-control-disabled': { view: 'list', control: 'disabled', detail: 'offline' },
    'Ops-31-Servers-running': { view: 'list', detail: 'saving' },
    'Ops-32-Servers-empty': { view: 'empty' },
    'Ops-33-Servers-drop': { view: 'drop' },
    'Ops-52-Server-offline': { view: 'list', detail: 'offline' },
    'Ops-54-Launch-failed': { view: 'list', detail: 'offline', mission: 'Chernarus, kr_iron_wake_3', result: launchFailed },
    'Ops-55-Launched-warnings': { view: 'list', detail: 'launching', result: launchedWithWarning },
    'Ops-60-Servers-load-failed': { view: 'failed' },
    'Ops-61-Servers-live-stopped': { view: 'list', detail: 'running' },
    'Ops-57-Stop-server': { view: 'list', detail: 'running', confirm: 'stop' },
    'Ops-58-Server-delete': { view: 'list', detail: 'offline', confirm: 'delete' },
    'Ops-59-Kill-all': { view: 'list', detail: 'running' },
    'Ops-18-Add-server': { view: 'list', detail: 'running', edit: 'add' },
    'Ops-19-Edit-server': { view: 'list', detail: 'offline', edit: 'edit' },
    'Ops-53-Mission-picker': { view: 'list', detail: 'offline', picker: 'open' },
    'Ops-56-Server-log': { view: 'log', detail: 'running' },
    'Mobile-92-Phone-Servers': { view: 'list' },
    'Mobile-104-Tablet-Servers': { view: 'list', detail: 'running' },
    'Mobile-105-Tablet-Edit-server': { view: 'list', detail: 'offline', edit: 'edit' },
    'Mobile-93-Phone-Server': { view: 'detail', detail: 'running' },
    'Mobile-94-Phone-Server-offline': { view: 'detail', detail: 'offline' },
    'Mobile-95-Phone-Launch-failed': { view: 'detail', detail: 'offline', mission: 'Chernarus, kr_iron_wake_3', result: launchFailed },
    'Mobile-96-Phone-Server-log': { view: 'log' },
    'Mobile-97-Phone-Edit-server': { view: 'list', edit: 'edit' },
    'Mobile-98-Phone-Add-server': { view: 'list', edit: 'add' },
};

const npcViews: Record<string, NpcsView> = {
    'Ops-14-NPCs': { selected: 'farid', playing: 'Neutral' },
    'W-Ops-14-NPCs-fix': { selected: 'farid', playing: 'Neutral' },
    'Mobile-89-Phone-NPCs': {},
    'Mobile-90-Phone-NPC-voice': { selected: 'dmitri' },
    'Mobile-91-Phone-Upload-voice': { upload: { name: 'Interpreter', focused: true, sample: { file: 'interpreter_sample.wav', seconds: 8.4 } } },
    'Mobile-106-Tablet-NPCs': { selected: 'farid', playing: 'Neutral' },
    'Ops-15-NPC-moods': { selected: 'village_chief' },
    'Ops-39-NPC-generating': { selected: 'dmitri' },
    'Ops-40-NPCs-empty': { empty: true },
    'Ops-50-NPCs-no-match': { filter: 'sergei' },
    'Ops-51-NPC-error': { selected: 'radio_operator', error: true },
    'Ops-16-Upload-voice': { upload: { name: 'Interpreter', focused: true, sample: { file: 'interpreter_sample.wav', seconds: 8.4 } } },
    'Ops-48-Upload-voice-invalid': { upload: { name: 'Hassan', focused: true, sample: { file: 'hassan_v2.wav', seconds: 2.1 } } },
    'Ops-49-NPC-delete': { selected: 'farid', deleting: true },
};

const noop: ServerActions = { onStop: () => {}, onKill: () => {}, onDelete: () => {}, onLaunch: () => {} };
const npcNoop: NpcActions = { onUpload: () => {}, onDelete: () => {} };

function LiveStopped({ onReconnect }: { onReconnect: () => void }) {
    return <div className="lu" role="status"><i className="mi">sync_problem</i><span className="f">Live updates stopped at 19:42. Server states may be out of date</span><button type="button" className="bt s" style={{ borderRadius: 6 }} onClick={onReconnect}>Reconnect</button></div>;
}

function render(board: OpsBoard, killAll: boolean, setKillAll: (open: boolean) => void): { body: ReactNode; strip?: ReactNode; overlay?: ReactNode } {
    const npcSpec = npcViews[board.id] ?? npcViews['Ops-14-NPCs'];
    if (board.tab === 'NPCs') return { body: board.layout === 'phone' ? <PhoneNpcsBody spec={npcSpec} /> : <NpcsBody spec={npcSpec} actions={npcNoop} compact={board.layout === 'tablet'} /> };
    const spec = views[board.id] ?? views['Ops-17-Servers'];
    const strip = board.id === 'Ops-61-Servers-live-stopped' ? <LiveStopped onReconnect={() => {}} /> : undefined;
    const overlay = killAll ? <KillAllDialog count={5} saving="Tertiary" onCancel={() => setKillAll(false)} onKill={() => setKillAll(false)} /> : undefined;
    if (board.layout === 'phone') return { body: <PhoneServersBody spec={spec} actions={{ ...noop, onKill: () => setKillAll(true) }} />, overlay };
    return { body: <ServersBody spec={spec} actions={{ ...noop, onKill: () => setKillAll(true) }} onRetry={() => {}} compact={board.layout === 'tablet'} />, strip, overlay };
}

export function OpsServers({ id, tab = 'Servers' }: { id?: string; tab?: OpsBoard['tab'] }) {
    const board = opsServersBoard(id ?? (tab === 'NPCs' ? 'Ops-14-NPCs' : 'Ops-17-Servers'));
    const [killAll, setKillAll] = useState(board.id === 'Ops-59-Kill-all');
    const { body, strip, overlay } = render(board, killAll, setKillAll);
    return <OpsServersFrame frame={{ ...board, strip, overlay }}>{body}</OpsServersFrame>;
}
