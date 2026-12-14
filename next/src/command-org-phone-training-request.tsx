import { useState, type KeyboardEvent } from 'react';
import { CommandOrgTrainingGrid } from './command-org-training-grid';
import type { TrainingRequest } from './command-org-training';
import './command-org-training-grid.css';
import './command-org-phone-training-request.css';

export function CommandOrgPhoneTrainingRequest({ fixture, onSubmit, onClose }: { fixture: TrainingRequest; onSubmit: (request: TrainingRequest) => void; onClose: () => void }) {
    const [members, setMembers] = useState(fixture.members);
    const [training, setTraining] = useState(fixture.training);
    const [action, setAction] = useState(fixture.action);
    const [excluded, setExcluded] = useState<string[]>([]);
    const existing = fixture.existing ?? {};
    const assignments = members.flatMap(member => training.filter(item => !existing[member]?.includes(item) && !excluded.includes(JSON.stringify([member, item]))).map(item => ({ member, training: item })));
    const add = (event: KeyboardEvent<HTMLInputElement>, setter: (values: string[]) => void, values: string[]) => { if (event.key === 'Enter') { event.preventDefault(); const value = event.currentTarget.value.trim(); if (value) setter([...values, value]); event.currentTarget.value = ''; } };
    const toggle = (key: string) => setExcluded(values => values.includes(key) ? values.filter(value => value !== key) : [...values, key]);
    return <form className="nlx fs command-org-phone-training-request" onSubmit={event => { event.preventDefault(); onSubmit({ members, training, action, assignments }); }}><div className="fsh"><button type="button" className="ib" aria-label="Back" onClick={onClose}><i className="mi">arrow_back</i></button><span className="ttl3" style={{ fontSize: 18 }}>Update training</span></div><div className="dbd"><div className="fsx">{([['Members', members, setMembers, 'Add member'], ['Training', training, setTraining, 'Add training']] as const).map(([label, values, setter, placeholder]) => <div className="cf" key={label}><label htmlFor={`phone-request-${label}`}>{label}</label><div className="chips">{values.map(value => <button type="button" className="cp2" key={value} onClick={() => setter(values.filter(item => item !== value))}>{value}<i className="mi">close</i></button>)}<input id={`phone-request-${label}`} className="ph" placeholder={placeholder} onKeyDown={event => add(event, setter, values)} /></div></div>)}<div className="seg3">{(['Add', 'Remove'] as const).map(value => <button type="button" className={action === value ? 'on' : undefined} key={value} onClick={() => setAction(value)}>{value}</button>)}</div><CommandOrgTrainingGrid members={members} training={training} existing={existing} excluded={excluded} onToggle={toggle} /></div></div><span className="f" /><button type="submit" className="gd wide" disabled={assignments.length === 0}>{`${action} ${assignments.length} training records`}</button></form>;
}
