import { useState } from 'react';
import { commandOrgMembers } from './command-org-members-fixture';
import { Flag } from './command-org-members';

export function CommandOrgPhoneDetail({ name, unattached = false }: { name: string; unattached?: boolean }) {
    const member = commandOrgMembers.find(item => item.name === name);
    const [medic, setMedic] = useState(member?.details?.medic ?? false);
    const [engineer, setEngineer] = useState(member?.details?.engineer ?? false);
    if (!member?.details) return null;
    const details = member.details;
    const tiles = [['Rank', details.rank, 'Promote or demote'], ['Role', member.role, 'Assign role'], ['Unit', details.unit, 'Transfer']];
    return <div className="o6f"><div className="o6h"><a className="ib" href="/command/phone/members/grouped" aria-label="Back"><i className="mi">arrow_back</i></a>Member</div><div className="o6b"><div className="mFs"><div className="m6sh"><Flag country={member.country} /><b>{member.name}</b></div><div className="mBg">{tiles.map(([label, value, action]) => <a className="mBt mBw" key={label}><small>{label}</small><b>{value}</b><span className="a">{action}<i className="mi">chevron_right</i></span></a>)}</div><div><p className="m6k">Units</p><div className="mCu">{details.units.map((unit, index) => <div key={unit}>{unit}{index === 0 && details.unitBadge ? <span className="t">{details.unitBadge}</span> : null}</div>)}</div></div><div><p className="m6k">Training</p><div className="m6tags">{details.training.map(training => <span key={training}>{training}</span>)}<a className="mFc"><i className="mi">add</i>Add or remove</a></div></div><div><p className="m6k">Qualifications</p><div className="m6q">{[['Medic', medic, setMedic], ['Engineer', engineer, setEngineer]].map(([label, enabled, set]) => <label key={label as string}><span className={`m6sw${enabled ? ' on' : ''}`} role="switch" aria-checked={Boolean(enabled)} tabIndex={0} onClick={() => (set as (value: boolean) => void)(!enabled)} onKeyDown={event => { if (event.key === ' ') { event.preventDefault(); (set as (value: boolean) => void)(!enabled); } }} />{label as string}<small>{label === 'Engineer' ? 'Assigned as an engineer in game' : 'Assigned as a medic in game'}</small></label>)}</div>{details.attachment ? <div className="mDq"><span className="mi ic">medical_services</span>Medic attachment<small>{unattached ? 'Not attached to a troop' : `Attached to ${details.attachment}`}</small><a>{unattached ? 'Attach' : 'Change'}</a></div> : null}</div></div></div></div>;
}
