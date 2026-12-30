import { BusyButton } from '../../../ui/busy-button';
import { useState } from 'react';
import type { DischargeCollection } from './discharge-rows';
import { PersDialog } from './pers-dialog';

const limit = 200;

export function reinstateLead(person: DischargeCollection): string {
    const count = person.discharges.length;
    const rejoins = Math.max(0, 3 - count);
    const can = rejoins ? `can rejoin ${rejoins} more time${rejoins === 1 ? '' : 's'}` : 'cannot rejoin without approval';
    return `${person.name} has ${count} discharge${count === 1 ? '' : 's'} and ${can}. Command reviews the request`;
}

export function ReinstateDialog({ person, draft, busy, onClose, onSubmit }: { person: DischargeCollection; draft: string; busy: boolean; onClose: () => void; onSubmit: (reason: string) => void }) {
    const [reason, setReason] = useState(draft);
    const ready = !!reason.trim() && !busy;
    const footer = <div className="dft2"><button type="button" className="gb" disabled={busy} onClick={onClose}>Cancel</button><span className="f" /><BusyButton busy={busy} type="submit" className="gd" disabled={!ready}>Submit</BusyButton></div>;
    return <PersDialog title="Reinstate Request" onClose={onClose} onSubmit={() => { if (ready) onSubmit(reason.trim()); }} footer={footer}>
        <p className="lead">{reinstateLead(person)}</p>
        <div className="dbd">
            <div className="cf"><label htmlFor="reinstate-reason">Reason</label><div className="inp2 ta"><textarea id="reinstate-reason" maxLength={limit} required placeholder="Why they should be reinstated" value={reason} onChange={event => setReason(event.target.value)} /></div><span className="count">{`${reason.length} / ${limit}`}</span></div>
        </div>
    </PersDialog>;
}
