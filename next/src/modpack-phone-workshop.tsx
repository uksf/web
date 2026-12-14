import { useState, type CSSProperties } from 'react';
import { workshopGroups } from './modpack-workshop-data';
import { ModpackPhoneLayout } from './modpack-phone-layout';
import { ModpackWorkshopDialog, type WorkshopDialog } from './modpack-workshop-dialog';

type Row = { name: string; detail: string; actions?: string[]; error?: boolean };
const groups: { name: string; count: string; colour: string; rows: Row[] }[] = [
    { name: 'Needs attention', count: '2', colour: '#ef6b5f', rows: [{ name: 'Jet Pack Mod', detail: 'Choose which files to install', actions: ['Select files'] }, { name: 'Zeus Enhanced Extras', detail: 'Download failed: Steam timed out', actions: ['View error', 'Retry'], error: true }] },
    { name: 'In progress', count: '1', colour: '#e8913a', rows: [{ name: 'RHS Compat ACE', detail: 'Updating, 64% downloaded', actions: [] }] },
    ...workshopGroups.map((group, index) => ({ ...group, rows: group.rows.slice(0, index === 2 ? 8 : undefined).map(([name, detail]) => ({ name, detail, actions: index === 0 ? ['Update'] : index === 1 ? ['Delete'] : undefined })) })),
];

export function ModpackPhoneWorkshop({ height }: { height: number }) {
    const [search, setSearch] = useState('');
    const [removed, setRemoved] = useState<string[]>([]);
    const [retrying, setRetrying] = useState(false);
    const [menu, setMenu] = useState('');
    const [dialog, setDialog] = useState<WorkshopDialog | null>(null);
    return <ModpackPhoneLayout height={height} page="Workshop"><div className="ptool"><div className="inp2"><i className="mi">search</i><input aria-label="Search mods" placeholder="Search mods" value={search} onChange={event => setSearch(event.target.value)} /></div><a href="/modpack/workshop/install" className="gd"><i className="mi">add</i>Install</a></div>{groups.map(group => <div className="mws" key={group.name}><div className="mwh" style={{ '--k': group.colour } as CSSProperties}><i />{group.name}<small>{group.count}</small></div><div className="pn" style={{ padding: 0 }}>{group.rows.filter(row => row.name.toLowerCase().includes(search.toLowerCase()) && !removed.includes(row.name)).map(row => <div className="pwk" key={row.name}><span className="t"><b>{row.name.startsWith('@') ? <><span className="at">@</span>{row.name.slice(1)}</> : row.name}</b><span className="f" /><button type="button" className="ib" aria-label={`Actions for ${row.name}`} aria-expanded={menu === row.name} onClick={() => setMenu(menu === row.name ? '' : row.name)}><i className="mi">more_vert</i></button></span><small>{row.error && !retrying ? <span className="er">{row.detail}</span> : row.error ? 'Retrying download' : row.detail}</small>{row.actions && <span className="acts">{row.actions.map(action => action === 'Select files' ? <a className="gd" href="/modpack/workshop/intervention" key={action}>{action}</a> : <button type="button" key={action} className={action === 'Update' ? 'gd' : `gb${action === 'Delete' ? ' gx' : ''}`} onClick={() => { if (action === 'View error') setDialog({ kind: 'error', detail: row.detail }); else if (action === 'Retry') setRetrying(true); else if (action === 'Update') setRemoved([...removed, row.name]); else setDialog({ kind: 'Delete', name: row.name }); }}>{action}</button>)}</span>}{menu === row.name && <button type="button" className="gb" onClick={() => { setDialog({ kind: 'Uninstall', name: row.name }); setMenu(''); }}>Uninstall</button>}</div>)}</div></div>)}<ModpackWorkshopDialog dialog={dialog} onClose={() => setDialog(null)} onRemove={name => setRemoved(current => [...current, name])} /></ModpackPhoneLayout>;
}
