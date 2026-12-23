import { ConfirmDialog, KillAllDialog, NoticeDialog } from './dialogs';
import type { NotStopped, ServerDialog } from './servers-actions';
import { killAllMessage, killMessage, stopAllMessage, stopMessage, type GameServer } from './servers-model';

export function NotStoppedDialog({ result, onClose }: { result: NotStopped; onClose: () => void }) {
    const { refused, also } = result;
    return <NoticeDialog icon="warning_amber" title={`${refused.length} server${refused.length === 1 ? ' was' : 's were'} not stopped`} quiet onClose={onClose}>
        {refused.map(({ id, name, reason }) => <p className="cbd" key={id}><b>{name}</b><br /><span data-feedback-secret>{reason}</span></p>)}
        {also ? <p className="cbd">{also}</p> : null}</NoticeDialog>;
}

export function ServerDialogs({ dialog, servers, onCancel, onConfirm }: { dialog: ServerDialog | null; servers: GameServer[]; onCancel: () => void; onConfirm: () => void }) {
    if (!dialog) return null;
    if (dialog.kind === 'killAll') return <KillAllDialog count={dialog.targets.length} targets={dialog.targets} message={killAllMessage(servers, dialog.targets.length)} onCancel={onCancel} onKill={onConfirm} />;
    if (dialog.kind === 'stop') return <ConfirmDialog confirm={{ icon: 'stop_circle', ...stopMessage(dialog.server), action: 'Stop server' }} onCancel={onCancel} onConfirm={onConfirm} />;
    if (dialog.kind === 'stopAll') return <ConfirmDialog confirm={{ icon: 'stop_circle', ...stopAllMessage(dialog.targets) }} onCancel={onCancel} onConfirm={onConfirm} />;
    if (dialog.kind === 'kill') return <ConfirmDialog confirm={{ icon: 'dangerous', ...killMessage(dialog.server), action: 'Kill server' }} onCancel={onCancel} onConfirm={onConfirm} />;
    if (dialog.kind === 'delete') return <ConfirmDialog confirm={{ icon: 'delete_outline', title: `Delete ${dialog.server.name}?`,
        lead: `Deletes the ${dialog.server.name} server and its settings`, detail: 'Mission files stay', action: 'Delete server', actionIcon: 'delete_outline' }}
        onCancel={onCancel} onConfirm={onConfirm} />;
    if (dialog.kind === 'mixed') return <ConfirmDialog confirm={{ icon: 'upload_file', title: 'Some of those files are not PBOs',
        lead: 'Upload only these files?', detail: dialog.files.map(file => file.name).join(', '), action: 'Upload' }}
        onCancel={onCancel} onConfirm={onConfirm} />;
    if (dialog.kind !== 'report') return null;
    const { report } = dialog;
    if (!report.reports.length) return <NoticeDialog icon="check_circle" title={`Uploaded ${report.mission}`} onClose={onConfirm} />;
    return <NoticeDialog icon="report_problem" title={`Mission file: ${report.mission}`} onClose={onConfirm}>
        <div className="rr">{report.reports.map((item, index) => <div className={item.error ? 'error' : 'warning'} key={index}>
        <i className="mi">{item.error ? 'error' : 'warning'}</i><b data-feedback-secret>{item.title}</b><span data-feedback-secret>{item.detail}</span>
        </div>)}</div></NoticeDialog>;
}
