import { Skeleton, words } from '../../skeleton';
import { BusyButton } from '../../../ui/busy-button';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthState } from '../../../core/auth-context';
import { useDialogFocus } from '../../../ui/dialog-frame';
import { Select } from '../../../ui/select';
import { useApiQuery } from '../../query';
import { ApplicationState, type ApplicationStateValue, type DetailedApplication, MembershipState, paths, type Recruiter } from './recruitment-data';
import { QueryNotice } from './query-notice';

export type Confirm = { kind: 'reject' | 'reset'; application: DetailedApplication };

function useShift(): boolean {
    const [shift, setShift] = useState(false);
    useEffect(() => {
        const track = (event: KeyboardEvent) => setShift(event.shiftKey);
        window.addEventListener('keydown', track);
        window.addEventListener('keyup', track);
        return () => { window.removeEventListener('keydown', track); window.removeEventListener('keyup', track); };
    }, []);
    return shift;
}

export function acceptableAge(application: DetailedApplication): boolean {
    const { years, months } = application.age;
    return years >= application.acceptableAge || years === application.acceptableAge - 1 && months === 11;
}

export function DecisionButtons({ application, busy, deciding, onState, onConfirm }: { application: DetailedApplication; busy: boolean; deciding?: ApplicationStateValue; onState: (state: ApplicationStateValue) => void; onConfirm: (confirm: Confirm) => void }) {
    const { permissions } = useAuthState();
    const override = useShift() && permissions.includes('SUPERADMIN');
    const { state } = application.account.application;
    const membership = application.account.membershipState;
    if (state === ApplicationState.Waiting) {
        const allowed = override || acceptableAge(application);
        return <>
            <BusyButton busy={busy} spin={deciding === ApplicationState.Rejected} type="button" className="gb" onClick={() => onConfirm({ kind: 'reject', application })}>Reject</BusyButton>
            <BusyButton busy={busy} spin={deciding === ApplicationState.Accepted} type="button" className="gd" disabled={!allowed} title={allowed ? undefined : 'Application cannot be accepted due to age requirements'} onClick={() => onState(ApplicationState.Accepted)}>Approve</BusyButton>
        </>;
    }
    if (state === ApplicationState.Accepted && membership === MembershipState.Member) return <BusyButton busy={busy} spin={deciding === ApplicationState.Waiting} type="button" className="gb rvred" onClick={() => onConfirm({ kind: 'reset', application })}>Reset to candidate</BusyButton>;
    if (membership === MembershipState.Discharged) return <Link className="gb" to={`/personnel/discharges?filter=${encodeURIComponent(application.account.lastname)}`}>View discharge</Link>;
    if (membership !== MembershipState.Member) return <BusyButton busy={busy} spin={deciding === ApplicationState.Waiting} type="button" className="gb" onClick={() => onState(ApplicationState.Waiting)}>Reactivate</BusyButton>;
    return null;
}

export function RecruiterSelect({ application, busy, phone, onAssign }: { application: DetailedApplication; busy: boolean; phone?: boolean; onAssign: (id: string) => void }) {
    const recruiters = useApiQuery<Recruiter[]>(paths.recruiters);
    if (recruiters.isPending) return <Skeleton label="Loading recruiters"><span>{words(18)}</span></Skeleton>;
    if (recruiters.isError) return <QueryNotice name="recruiters" pending={false} error={recruiters.isError} retry={() => recruiters.refetch()} />;
    const active = (recruiters.data ?? []).filter(item => item.active).map(item => ({ value: item.id, label: item.name }));
    const options = active.some(item => item.value === application.recruiterId) ? active : [{ value: application.recruiterId, label: application.recruiter }, ...active];
    const change = (value: string) => { if (!busy && value !== application.recruiterId) onAssign(value); };
    return <Select className="rvd" label="SR1" value={application.recruiterId} options={options} onChange={change}>{option => phone ? <><span><small>SR1</small>{` ${option.label}`}</span><i className="mi">arrow_drop_down</i></> : <><small>SR1</small>{option.label}<i className="mi">arrow_drop_down</i></>}</Select>;
}

const confirmText = {
    reject: (name: string) => ({ title: `Reject ${name}?`, body: `${name.split(' ')[0]} sees Rejected on the application. They can still reply in the chat`, icon: 'person_off', label: 'Reject application' }),
    reset: (name: string) => ({ title: `Reset ${name} to a Candidate?`, body: 'This removes their rank, unit and role assignments', icon: 'restart_alt', label: 'Reset to Candidate' })
};

export function ConfirmDialog({ confirm, onCancel, onConfirm }: { confirm: Confirm; onCancel: () => void; onConfirm: () => void }) {
    const ref = useDialogFocus(true, onCancel);
    const name = `${confirm.application.account.firstname} ${confirm.application.account.lastname}`;
    const text = confirmText[confirm.kind](name);
    return <div className="app-rec-dialog" onPointerDown={event => { if (event.target === event.currentTarget) onCancel(); }}>
        <div className="dlc" role="dialog" aria-modal="true" aria-labelledby="rec-confirm-title" tabIndex={-1} ref={ref}>
            <span className="dlic red"><i className="mi">{text.icon}</i></span>
            <h3 id="rec-confirm-title">{text.title}</h3>
            <p>{text.body}</p>
            <div className="dlf"><button type="button" className="bt s" onClick={onCancel}>Cancel</button><button type="button" className="bt rf" onClick={onConfirm}>{text.label}</button></div>
        </div>
    </div>;
}
