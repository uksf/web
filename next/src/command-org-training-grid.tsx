import { Fragment, type KeyboardEvent } from 'react';

export function CommandOrgTrainingGrid({ members, training, existing, excluded, onToggle }: { members: string[]; training: string[]; existing: Record<string, string[]>; excluded: string[]; onToggle: (key: string) => void }) {
    const toggleKey = (event: KeyboardEvent<HTMLSpanElement>, key: string) => {
        if (event.key === ' ') { event.preventDefault(); onToggle(key); }
    };
    return <div className="grd" style={{ gridTemplateColumns: `200px repeat(${training.length},1fr)` }}><span className="gh">Member</span>{training.map(item => <span className="gh c" key={item}>{item}</span>)}{members.map(member => <Fragment key={member}><span>{member}</span>{training.map(item => {
        const key = JSON.stringify([member, item]);
        const checked = !excluded.includes(key);
        return <span className="c" key={item}>{existing[member]?.includes(item) ? <span className="has">Has it</span> : <span className={`cbx${checked ? ' on' : ''}`} role="checkbox" aria-label={`${member}: ${item}`} aria-checked={checked} tabIndex={0} onClick={() => onToggle(key)} onKeyDown={event => toggleKey(event, key)}>{checked ? <i className="mi">check</i> : null}</span>}</span>;
    })}</Fragment>)}</div>;
}
