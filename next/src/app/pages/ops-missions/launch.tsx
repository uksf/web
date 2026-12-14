import type { MouseEvent } from 'react';
import { Icon } from '../../../ops-missions-bits';
import { useCore } from '../../core-context';
import { errorText, useCan, useSend, type MissionDto, type ValidationReport } from './data';
import { clock, fileMissing } from './format';

export function LaunchButton({ dto, campaignId, small = false, label = 'Launch' }: { dto: MissionDto; campaignId: string; small?: boolean; label?: string }) {
    const can = useCan();
    const { messages } = useCore();
    const { send, pending } = useSend();
    if (!can.launch) return null;
    const { mission } = dto;
    const missing = fileMissing(dto);
    const off = missing || pending;
    const at = clock(new Date(mission.scheduledTime));
    const title = missing ? 'Add the mission file before launching' : mission.autoLaunch ? `Launches by itself at ${at}. Hold Shift and click to launch now` : undefined;
    const launch = (event: MouseEvent) => {
        if (off) return;
        if (mission.autoLaunch && !event.shiftKey) {
            messages.show(`${mission.title} launches by itself at ${at}. Hold Shift and click Launch to start it now`);
            return;
        }
        send<ValidationReport[] | undefined>('POST', `/campaigns/${campaignId}/operations/${mission.operationId}/missions/${mission.id}/launch`, {}).then(
            reports => { if (reports?.length) messages.show(`Mission patched with warnings: ${reports.map(report => report.detail || report.title).join('; ')}`); },
            error => messages.show(errorText(error, 'Launch failed'))
        );
    };
    const name = [small ? 'b1 sm' : 'b1', off ? 'off' : ''].filter(Boolean).join(' ');
    return <button type="button" className={name} title={title} aria-disabled={off} onClick={launch}><Icon name={pending ? 'autorenew' : 'play_arrow'} />{pending ? 'Launching' : label}</button>;
}
