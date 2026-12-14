import { useState, type CSSProperties } from 'react';
import { commandOrgCoc, commandOrgGroups, commandOrgMembers, type CommandOrgMember } from './command-org-members-fixture';

const names = { gb: 'United Kingdom', ie: 'Ireland', ca: 'Canada', nl: 'Netherlands', de: 'Germany' };

export function Flag({ country }: { country: CommandOrgMember['country'] }) {
    return <svg className="fl" width="22" height="22" viewBox="0 0 30 20" preserveAspectRatio="xMidYMid slice" role="img" aria-label={names[country]}><clipPath id="fc"><circle cx="15" cy="10" r="10" /></clipPath><g clipPath="url(#fc)">{country === 'gb' ? <><rect width="30" height="20" fill="#012169" /><path d="M0 0L30 20M30 0L0 20" stroke="#fff" strokeWidth="4" /><path d="M0 0L30 20M30 0L0 20" stroke="#c8102e" strokeWidth="1.6" /><path d="M15 0V20M0 10H30" stroke="#fff" strokeWidth="6" /><path d="M15 0V20M0 10H30" stroke="#c8102e" strokeWidth="3.4" /></> : country === 'ie' ? <><rect width="10" height="20" fill="#169b62" /><rect x="10" width="10" height="20" fill="#fff" /><rect x="20" width="10" height="20" fill="#ff883e" /></> : country === 'ca' ? <><rect width="30" height="20" fill="#fff" /><rect width="7.5" height="20" fill="#d80621" /><rect x="22.5" width="7.5" height="20" fill="#d80621" /><path d="M15 4.5L17 8.5L19.5 7.8L18.4 11.6L20 12.4L15 15.8L10 12.4L11.6 11.6L10.5 7.8L13 8.5Z" fill="#d80621" /></> : <><rect width="30" height="7" fill={country === 'nl' ? '#ae1c28' : '#000'} /><rect y="7" width="30" height="6" fill={country === 'nl' ? '#fff' : '#dd0000'} /><rect y="13" width="30" height="7" fill={country === 'nl' ? '#21468b' : '#ffce00'} /></>}</g></svg>;
}

export function matches(member: CommandOrgMember, query: string) {
    const text = `${member.name} ${member.role} ${member.details?.rank ?? ''} ${member.details?.unit ?? ''} ${member.details?.units.join(' ') ?? ''}`.toLowerCase();
    return query.toLowerCase().split(/\s+or\s+/).some(group => group.split(/\s+and\s+/).every(term => text.includes(term.trim())));
}

function Qualification({ label, description, checked }: { label: string; description: string; checked: boolean }) {
    const [enabled, setEnabled] = useState(checked);
    return <label><span className={`m6sw${enabled ? ' on' : ''}`} role="switch" aria-label={label} aria-checked={enabled} tabIndex={0} onClick={() => setEnabled(!enabled)} onKeyDown={event => { if (event.key === ' ') { event.preventDefault(); setEnabled(!enabled); } }} />{label}<small>{description}</small></label>;
}

function GroupedMembers({ members, selected, onSelect, query, collapseAll }: { members: CommandOrgMember[]; selected: string; onSelect: (name: string) => void; query: string; collapseAll: boolean }) {
    const [collapsed, setCollapsed] = useState<string[]>(collapseAll ? commandOrgGroups.flatMap(item => item.unit ? [item.unit] : []) : []);
    let hiddenDepth = Infinity;
    return <>{commandOrgGroups.map(item => {
        if (item.depth <= hiddenDepth) hiddenDepth = Infinity;
        if (hiddenDepth !== Infinity) return null;
        const style = { '--d': item.depth } as CSSProperties;
        if (item.unit) {
            const isCollapsed = collapsed.includes(item.unit);
            if (isCollapsed) hiddenDepth = item.depth;
            return <button type="button" className="m7u" style={style} key={item.unit} aria-expanded={!isCollapsed} onClick={() => setCollapsed(isCollapsed ? collapsed.filter(name => name !== item.unit) : [...collapsed, item.unit!])}><i className="mi">{isCollapsed ? 'chevron_right' : 'expand_more'}</i>{item.unit}<small>{item.count}</small></button>;
        }
        const member = members.find(entry => entry.name === item.member);
        return member && matches(member, query) ? <button type="button" className={`mBi${member.name === selected ? ' on' : ''}`} style={style} key={member.name} onClick={() => onSelect(member.name)}><Flag country={member.country} /><b>{member.name}</b><small>{member.role}</small></button> : null;
    })}</>;
}

export function CommandOrgMembers({ members = commandOrgMembers, initialMember = 'Sgt.Holloway.P', initialMode = 'All', initialGrouped = false, onTraining, dialogOpen = false, unattached = false, tablet = false }: { members?: CommandOrgMember[]; initialMember?: string; initialMode?: 'All' | 'My CoC' | 'My unit'; initialGrouped?: boolean; unattached?: boolean; dialogOpen?: boolean; tablet?: boolean; onTraining?: (member: string, training: string[]) => void }) {
    const [query, setQuery] = useState('');
    const [selected, setSelected] = useState(initialMember);
    const [mode, setMode] = useState(initialMode);
    const [grouped, setGrouped] = useState(initialGrouped);
    const [collapseAll, setCollapseAll] = useState(false);
    const current = members.find(member => member.name === selected);
    const ordered = mode === 'My CoC' ? commandOrgCoc.flatMap(name => members.filter(member => member.name === name)) : members;
    const hint = <div className="m6hint"><i className="mi">info</i>Combine words with <code>AND</code> or <code>OR</code>, for example <code>Medic AND Sabre</code></div>;
    return <div className="m6"><div className="m6tb"><div className="inp2"><i className="mi">search</i><input className="ph" aria-label="Search members" placeholder="Name, rank, role or unit" value={query} onChange={event => setQuery(event.target.value)} /></div>{grouped ? hint : null}<span className="m6seg">{(['All', 'My CoC', 'My unit'] as const).map(option => <button type="button" key={option} className={mode === option ? 'on' : undefined} onClick={() => setMode(option)}>{option}</button>)}</span><button type="button" className={`gb${grouped ? ' sel2' : ''}`} onClick={() => setGrouped(!grouped)}><i className="mi">account_tree</i>Group by unit</button><span className="f" />{grouped ? <button type="button" className="ib gb" aria-label={collapseAll ? 'Expand all units' : 'Collapse all units'} onClick={() => setCollapseAll(!collapseAll)}><i className="mi">{collapseAll ? 'unfold_more' : 'unfold_less'}</i></button> : <span className="m6pg">{mode === 'My CoC' ? '1 – 6 of 6' : '1 – 15 of 29'}<i className="mi">chevron_left</i><i className="mi">chevron_right</i></span>}</div>{grouped ? null : hint}<div className="m6split" style={tablet ? { gridTemplateColumns: '420px 1fr' } : undefined}>{tablet ? <div className="pk8"><a className="sel" href="#"><span className="lb">Member</span><b>{current?.name}</b><span className="f" /><small>{current ? `${current.role} · ${current.details?.unit ?? ''}` : ''}</small><i className="mi">expand_more</i></a></div> : <div className={`pn m6t m7l ${grouped ? 'mBl' : 'mFl'}`}>{grouped ? <GroupedMembers key={String(collapseAll)} members={ordered} selected={selected} onSelect={setSelected} query={query} collapseAll={collapseAll} /> : ordered.filter(member => matches(member, query)).map(member => <button type="button" className={`mBi${member.name === selected ? ' on' : ''}`} key={member.name} onClick={() => setSelected(member.name)}><Flag country={member.country} /><b>{member.name}</b><small>{member.role}</small></button>)}</div>}{current ? <div className="pn m6sp mFd"><div className="m6sh"><Flag country={current.country} /><b>{current.name}</b></div>{current.details ? <><div className="mBg">{[['Rank', current.details.rank, 'Promote or demote'], ['Role', current.role, 'Assign role'], ['Unit', current.details.unit, 'Transfer']].map(([label, value, action]) => <a href="#" className={`mBt mBw${label === 'Rank' && current.details?.rankHover && mode === 'All' && !grouped && !dialogOpen ? ' h' : ''}`} key={label}><small>{label}</small><b>{value}</b><span className="a">{action}<i className="mi">chevron_right</i></span></a>)}</div><div><p className="m6k">Units</p><div className="mCu">{current.details.units.map((unit, index) => <div key={unit}>{unit}{index === 0 && current.details?.unitBadge ? <span className="t">{current.details.unitBadge}</span> : null}</div>)}</div></div><div><p className="m6k">Training</p><div className="m6tags">{current.details.training.map(item => <span key={item}>{item}</span>)}<a href="/command/training" className="mFc" onClick={event => { if (onTraining) { event.preventDefault(); onTraining(current.name, current.details?.training.slice(-2) ?? []); } }}><i className="mi">add</i>Add or remove</a></div></div><div><p className="m6k">Qualifications</p><div className="m6q"><Qualification key={`${current.name}-medic`} label="Medic" description="Assigned as a medic in game" checked={current.details.medic} /><Qualification key={`${current.name}-engineer`} label="Engineer" description="Assigned as an engineer in game" checked={current.details.engineer} /></div>{current.details.attachment ? <div className="mDq"><span className="mi ic">medical_services</span>Medic attachment<small>{unattached && selected === initialMember ? 'Not attached to a troop' : `Attached to ${current.details.attachment}`}</small><a href="#">{unattached && selected === initialMember ? 'Attach' : 'Change'}</a></div> : null}</div></> : <div className="mBg"><div className="mBt"><small>Role</small><b>{current.role}</b></div></div>}</div> : null}</div></div>;
}
