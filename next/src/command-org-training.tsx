import { useState, type CSSProperties, type FormEvent, type KeyboardEvent } from 'react';
import { CommandOrgTrainingGrid } from './command-org-training-grid';
import './command-org-training-grid.css';

export type TrainingRequest = { members: string[]; training: string[]; action: 'Add' | 'Remove'; existing?: Record<string, string[]>; assignments?: { member: string; training: string }[] };

const requestTypes = [
    ['stars', 'Promote or demote', '#6fb87a'],
    ['swap_horiz', 'Transfer', '#6498d4'],
    ['assignment_ind', 'Assign role', '#9b85c8'],
    ['military_tech', 'Chain of command position', '#b8966c'],
    ['group_off', 'Unit removal', '#d76b7c'],
    ['medical_services', 'Medic attachment', '#4ab0b8'],
    ['person_off', 'Discharge', '#d04444'],
    ['school', 'Update training', '#8fb08a'],
];

export function CommandOrgTraining({ fixture, onSubmit, onClose }: { fixture: TrainingRequest; onSubmit: (request: TrainingRequest) => void; onClose: () => void }) {
    const [members, setMembers] = useState(fixture.members);
    const [training, setTraining] = useState(fixture.training);
    const [action, setAction] = useState(fixture.action);
    const [excluded, setExcluded] = useState<string[]>([]);
    const existing = fixture.existing ?? {};
    const assignments = members.flatMap(member => training.filter(item => !existing[member]?.includes(item) && !excluded.includes(JSON.stringify([member, item]))).map(item => ({ member, training: item })));
    const toggle = (key: string) => setExcluded(values => values.includes(key) ? values.filter(value => value !== key) : [...values, key]);
    const addEntry = (event: KeyboardEvent<HTMLInputElement>, setter: (update: (values: string[]) => string[]) => void) => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        const value = event.currentTarget.value.trim();
        if (value) setter(values => [...values, value]);
        event.currentTarget.value = '';
    };
    const submit = (event: FormEvent) => {
        event.preventDefault();
        onSubmit({ members, training, action, ...(members.length > 1 ? { assignments } : {}) });
    };
    return <><div className="ovl" /><form className="dlg3" style={{ width: 900, marginLeft: -408 }} onSubmit={submit} aria-label="New request"><div className="dh"><span className="ttl3">New request</span><span className="f" /><button type="button" className="ib" aria-label="Close" onClick={onClose}><i className="mi">close</i></button></div><div className="dbd"><div className="nr2"><div className="rail">{requestTypes.map(([icon, label, color]) => <a className={label === 'Update training' ? 'on' : ''} style={{ '--tc': color } as CSSProperties} key={label}><i className="mi">{icon}</i>{label}</a>)}</div><div className="frm"><div className="cf"><label htmlFor="command-org-training-members">Members</label><div className="chips">{members.map(member => <button type="button" className="cp2" key={member} onClick={() => setMembers(members.filter(value => value !== member))}>{member}<i className="mi">close</i></button>)}<input id="command-org-training-members" className="ph" placeholder="Add member" onKeyDown={event => addEntry(event, setMembers)} /></div></div><div className="cf"><label htmlFor="command-org-training-items">Training</label><div className="chips">{training.map(item => <button type="button" className="cp2" key={item} onClick={() => setTraining(training.filter(value => value !== item))}>{item}<i className="mi">close</i></button>)}<input id="command-org-training-items" className="ph" placeholder="Add training" onKeyDown={event => addEntry(event, setTraining)} /></div></div><div className="seg3">{(['Add', 'Remove'] as const).map(value => <button type="button" key={value} className={action === value ? 'on' : undefined} onClick={() => setAction(value)}>{value}</button>)}</div>{members.length > 1 && training.length ? <CommandOrgTrainingGrid members={members} training={training} existing={existing} excluded={excluded} onToggle={toggle} /> : null}</div></div></div><div className="dft2"><button type="button" className="gb" onClick={onClose}>Cancel</button><span className="f" /><button type="submit" className="gd" disabled={assignments.length === 0}>{`${action} ${members.length > 1 ? assignments.length : training.length} training records`}</button></div></form></>;
}
