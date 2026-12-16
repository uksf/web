import { useQueryClient } from '@tanstack/react-query';
import { apiKey, useApiMutation } from '../../query';
import { Flag } from './flag';
import type { RequestKind } from '../cmd-requests/request-kinds';
import { memberName, type Member } from './types';

type Qualifications = Member['qualifications'];

const qualifications: [keyof Qualifications, string, string][] = [['medic', 'Medic', 'Assigned as a medic in game'], ['engineer', 'Engineer', 'Assigned as an engineer in game']];

export function useQualifications(member: Member, onSaved: (next: Qualifications) => void, onError: (error: unknown) => void) {
    const client = useQueryClient();
    const save = useApiMutation<Qualifications>('PUT', `/accounts/${encodeURIComponent(member.id)}/qualifications`);
    const toggle = (key: keyof Qualifications) => {
        const next = { ...member.qualifications, [key]: !member.qualifications[key] };
        onSaved(next);
        save.mutate(next, {
            onSuccess: () => {
                void client.invalidateQueries({ queryKey: apiKey(`/accounts/${encodeURIComponent(member.id)}/qualifications`) });
                void client.invalidateQueries({ queryKey: apiKey(`/accounts/training?${new URLSearchParams([['ids', member.id]])}`) });
            },
            onError: error => { onSaved(member.qualifications); onError(error); }
        });
    };
    return { toggle, pending: save.isPending };
}

export function MemberDetail({ member, troopName, onRequest, onQualifications, onError }: { member: Member; troopName: (id: string) => string | undefined; onRequest: (kind: RequestKind) => void; onQualifications: (next: Qualifications) => void; onError: (error: unknown) => void }) {
    const { toggle, pending } = useQualifications(member, onQualifications, onError);
    const tiles: [string, string | undefined, string, RequestKind][] = [
        ['Rank', member.rankObject?.name, 'Promote or demote', 'rank'],
        ['Role', member.roleObject?.name, 'Assign role', 'role'],
        ['Unit', member.unitObject?.name, 'Transfer', 'transfer']
    ];
    const sfm = (member.unitObjects ?? []).some(unit => unit.shortname === 'SFM');
    const troop = member.attachedTroop ? troopName(member.attachedTroop) ?? 'a troop' : null;
    return <>
        <div className="m6sh"><Flag nation={member.nation} /><b>{memberName(member)}</b></div>
        <div className="mBg">{tiles.map(([label, value, action, kind]) => <button type="button" className="mBt mBw" key={label} onClick={() => onRequest(kind)}><small>{label}</small><b>{value ?? 'Not set'}</b><span className="a">{action}<i className="mi">chevron_right</i></span></button>)}</div>
        <div><p className="m6k">Units</p><div className="mCu">{(member.unitObjects ?? []).map(unit => <div key={unit.id}>{unit.name}{unit.memberRole ? <span className="t">{unit.memberRole}</span> : null}</div>)}</div></div>
        <div><p className="m6k">Training</p><div className="m6tags">{member.trainings.map(training => <span key={training.id}>{training.name}</span>)}<button type="button" className="mFc" onClick={() => onRequest('training')}><i className="mi">add</i>Add or remove</button></div></div>
        <div><p className="m6k">Qualifications</p>
            <div className="m6q">{qualifications.map(([key, label, description]) => <label key={key}><button type="button" className={`m6sw${member.qualifications[key] ? ' on' : ''}`} role="switch" aria-label={label} aria-checked={member.qualifications[key]} disabled={pending} onClick={() => toggle(key)} />{label}<small>{description}</small></label>)}</div>
            {sfm ? <div className="mDq"><span className="mi mdq-icon" aria-hidden="true">medical_services</span>Medic attachment<small>{troop ? `Attached to ${troop}` : 'Not attached to a troop'}</small><button type="button" onClick={() => onRequest('medic')}>{troop ? 'Change' : 'Attach'}</button></div> : null}
        </div>
    </>;
}
