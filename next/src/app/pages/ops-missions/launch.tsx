import { useState } from 'react';
import { Icon } from '../../../ops-missions-bits';
import { ConfirmDialog } from '../../../ui/confirm-dialog';
import { useCore } from '../../core-context';
import { errorText, useCan, useSend, type MissionDto, type ValidationReport } from './data';
import { autoLaunchPending, clock, fileMissing } from './format';

export function LaunchButton({ dto, campaignId, small = false, label = 'Launch' }: { dto: MissionDto; campaignId: string; small?: boolean; label?: string }) {
    const can = useCan();
    const { messages } = useCore();
    const { send, pending } = useSend();
    const [confirming, setConfirming] = useState(false);
    if (!can.launch) return null;
    const { mission } = dto;
    const missing = fileMissing(dto);
    const off = missing || pending;
    const at = clock(new Date(mission.scheduledTime));
    const automatic = autoLaunchPending(mission);
    const title = missing ? 'Add the mission file before launching' : automatic ? `Launches by itself at ${at}` : undefined;
    const path = `/campaigns/${campaignId}/operations/${mission.operationId}/missions/${mission.id}/launch`;
    const start = () => {
        setConfirming(false);
        send<ValidationReport[] | undefined>('POST', path, {}).then(
            reports => { if (reports?.length) messages.attention('Mission patched with warnings', { body: reports.map(report => report.detail || report.title).join('; ') }); },
            error => messages.failed(errorText(error, 'Launch failed'))
        );
    };
    const launch = () => {
        if (off) return;
        if (automatic) setConfirming(true); else start();
    };
    const name = [small ? 'b1 sm' : 'b1', off ? 'off' : ''].filter(Boolean).join(' ');
    const confirm = confirming
        ? <ConfirmDialog title={`Launch ${mission.title} now?`} body={`It launches by itself at ${at}`} confirmLabel="Launch" scrim interactive onCancel={() => setConfirming(false)} onConfirm={start} />
        : null;
    return <>
        <button type="button" className={name} title={title} aria-disabled={off} onClick={launch}><Icon name={pending ? 'autorenew' : 'play_arrow'} />{pending ? 'Launching' : label}</button>
        {confirm}
    </>;
}
