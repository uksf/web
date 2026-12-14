import { useState, type CSSProperties } from 'react';
import './command-requests-member-background.css';

const members = [
    ['United Kingdom', 'OffCdt.Abernethy.F', 'Platoon Mortarman'],
    ['United Kingdom', 'LtCol.Ashworth.R', 'Director Special Forces'],
    ['United Kingdom', 'FS.Brennan.C', 'JSFAW Instructor'],
    ['Ireland', 'FltLt.Calloway.E', '2iC JSFAW'],
    ['Canada', 'SAC.Draycott.H', 'JSFAW Pilot'],
    ['United Kingdom', 'Pte.Dunmore.W', 'Rifleman (AT)'],
    ['United Kingdom', 'LAC.Ellingham.O', 'JSFAW Instructor'],
    ['United Kingdom', 'LCpl.Fairbairn.G', 'Combat Medic'],
    ['United Kingdom', 'Pte.Fenwick.C', 'Rifleman'],
    ['United Kingdom', 'Pte.Gallagher.S', 'Rifleman'],
    ['United Kingdom', 'Rct.Haldane.I', 'Trainee'],
    ['United Kingdom', 'SqnLdr.Hartley.J', 'Commanding Officer JSFAW'],
    ['Netherlands', 'Sgt.Holloway.P', 'NCOiC SFM'],
    ['United Kingdom', 'WO2.Kendrick.D', 'Commander Officer Strike'],
    ['Germany', 'Pte.Kowalski.J', 'Gunner'],
];

function Flag({ country }: { country: string }) {
    return <svg aria-label={country} className="fl" height="22" preserveAspectRatio="xMidYMid slice" role="img" viewBox="0 0 30 20" width="22"><clipPath id="fc"><circle cx="15" cy="10" r="10" /></clipPath><g clipPath="url(#fc)">{country === 'United Kingdom' ? <><rect fill="#012169" height="20" width="30" /><path d="M0 0L30 20M30 0L0 20" stroke="#fff" strokeWidth="4" /><path d="M0 0L30 20M30 0L0 20" stroke="#c8102e" strokeWidth="1.6" /><path d="M15 0V20M0 10H30" stroke="#fff" strokeWidth="6" /><path d="M15 0V20M0 10H30" stroke="#c8102e" strokeWidth="3.4" /></> : country === 'Canada' ? <><rect fill="#fff" height="20" width="30" /><rect fill="#d80621" height="20" width="7.5" /><rect fill="#d80621" height="20" width="7.5" x="22.5" /><path d="M15 4.5L17 8.5L19.5 7.8L18.4 11.6L20 12.4L15 15.8L10 12.4L11.6 11.6L10.5 7.8L13 8.5Z" fill="#d80621" /></> : country === 'Ireland' ? <><rect fill="#169b62" height="20" width="10" /><rect fill="#fff" height="20" width="10" x="10" /><rect fill="#ff883e" height="20" width="10" x="20" /></> : <><rect fill={country === 'Germany' ? '#000' : '#ae1c28'} height="7" width="30" /><rect fill={country === 'Germany' ? '#dd0000' : '#fff'} height="6" width="30" y="7" /><rect fill={country === 'Germany' ? '#ffce00' : '#21468b'} height="7" width="30" y="13" /></>}</g></svg>;
}

function Qualification({ title, description, initial }: { title: string; description: string; initial: boolean }) {
    const [checked, setChecked] = useState(initial);
    return <label><span className={`m6sw${checked ? ' on' : ''}`} role="switch" aria-label={title} aria-checked={checked} tabIndex={0} onClick={() => setChecked(!checked)} onKeyDown={event => { if (event.key === ' ') { event.preventDefault(); setChecked(!checked); } }} />{title}<small>{description}</small></label>;
}

export function CommandRequestsMemberBackground() {
    const [search, setSearch] = useState('');
    return <div className="m6"><div className="m6tb"><div className="inp2"><i className="mi">search</i><input className="ph" aria-label="Search members" placeholder="Name, rank, role or unit" value={search} onChange={event => setSearch(event.target.value)} /></div><span className="m6seg"><span className="on">All</span><span>My CoC</span><span>My unit</span></span><span className="gb"><i className="mi">account_tree</i>Group by unit</span><span className="f" /><span className="m6pg">1 – 15 of 29<i className="mi">chevron_left</i><i className="mi">chevron_right</i></span></div><div className="m6hint"><i className="mi">info</i>Combine words with <code>AND</code> or <code>OR</code>, for example <code>Medic AND Sabre</code></div><div className="m6split"><div className="pn m6t m7l mFl">{members.filter(member => member.join(' ').toLowerCase().includes(search.toLowerCase())).map(([country, name, role]) => <a href="/command/members" className={`mBi${name === 'Sgt.Holloway.P' ? ' on' : ''}`} style={{ '--d': 1 } as CSSProperties} key={name}><Flag country={country} /><b>{name}</b><small>{role}</small></a>)}</div><div className="pn m6sp mFd"><div className="m6sh"><Flag country="Netherlands" /><b>Sgt.Holloway.P</b></div><div className="mBg">{[['Rank', 'Sergeant', 'Promote or demote', 'Cmd-24-Request-from-member'], ['Role', 'NCOiC SFM', 'Assign role', 'Cmd-03-3-Request-dialog'], ['Unit', 'SFM', 'Transfer', 'Cmd-03-2-Request-dialog']].map(([label, value, action, target]) => <a className="mBt mBw" href={`/command-requests/${target}`} key={label}><small>{label}</small><b>{value}</b><span className="a">{action}<i className="mi">chevron_right</i></span></a>)}</div><div><p className="m6k">Units</p><div className="mCu"><div>SFM<span className="t">NCOiC</span></div><div>Pathfinders</div><div>SR6 Side Op Missions</div></div></div><div><p className="m6k">Training</p><div className="m6tags">{['Basic Training', 'Combat Medic', 'Adv Medical 1', 'Adv Medical 2', 'Fast Rope Qualified', 'Night Vision'].map(name => <span key={name}>{name}</span>)}<a className="mFc" href="/command/training"><i className="mi">add</i>Add or remove</a></div></div><div><p className="m6k">Qualifications</p><div className="m6q"><Qualification title="Medic" description="Assigned as a medic in game" initial /><Qualification title="Engineer" description="Assigned as an engineer in game" initial={false} /></div><div className="mDq"><span className="mi ic">medical_services</span>Medic attachment<small>Attached to Boat Troop</small><a href="/command-requests/Cmd-25-Medic-from-member">Change</a></div></div></div></div></div>;
}
