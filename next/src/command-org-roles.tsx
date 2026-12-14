import { useState } from 'react';
import './command-org-ranks.css';

export const roles: [string, number, number][] = [
    ['2iC JSFAW',1,10], ['Breacher',1,10], ['Combat Medic',1,10], ['Commander Officer Strike',1,10],
    ['Commanding Officer JSFAW',1,10], ['Commanding Officer Sabre',1,10], ['Director Special Forces',0,0],
    ['Gunner',0,0], ['JSFAW Instructor',0,0], ['JSFAW Pilot',1,10], ['JSFAW Trainee',0,0], ['Marksman',0,0],
    ['NCOiC SFC',0,0], ['NCOiC SFM',0,0], ['NCOiC Sabre',1,10], ['Platoon Mortarman',1,10], ['Reaper 1',1,10],
    ['Reaper 2',0,0], ['Reaper 3',1,10], ['Reaper Alpha',1,10], ['Reaper Bravo',0,0], ['Rifleman',10,60],
    ['Rifleman (AT)',1,10], ['Section 2iC',1,10], ['Section Leader',3,21], ['Sniper',2,15],
    ['Team Leader',4,26], ['Team Medic',4,26], ['Trainee',7,43], ['Troop Leader',1,10], ['Zeus',0,0],
];
const columns = 'minmax(0,1fr) 150px 64px';

export function CommandOrgRoles({ adding = false, onSubmit }: { adding?: boolean; onSubmit?: (name: string) => void }) {
    const [name, setName] = useState('Signaller');
    return <div className="k5" style={{ maxWidth: 760 }}><div className="pn kt"><div className="kr kh" style={{ gridTemplateColumns: columns }}><span>Role</span><span className="nr">Members</span><span /></div>{adding ? <form className="kr add top" style={{ gridTemplateColumns: columns }} onSubmit={event => { event.preventDefault(); onSubmit?.(name); }}><span className="ki on"><span><input name="name" aria-label="Role name" value={name} onChange={event => setName(event.target.value)} /></span></span><span className="ac wd ctl"><button type="submit" className="sbg">Add</button><a href="/command/roles" className="sbc">Cancel</a></span></form> : <div className="kr" style={{ gridTemplateColumns: columns }}><a href="/command/roles/add"><span className="ki ph">New role name</span></a></div>}{roles.map(([name,count,width]) => <div className="kr" style={{ gridTemplateColumns: columns }} key={name}><span className="nm">{name}</span><span className="mbar">{width ? <i style={{ width }} /> : null}<span className={`nr${count ? '' : ' n0'}`}>{count}</span></span><span className="ac"><a className="mi" aria-label={`Edit ${name}`} href={`/command/roles/edit?role=${encodeURIComponent(name)}`}>edit</a><a className="mi" aria-label={`Delete ${name}`} href={`/command/roles/delete?role=${encodeURIComponent(name)}`}>delete_outline</a></span></div>)}</div></div>;
}
