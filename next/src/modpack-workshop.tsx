import { useState, type CSSProperties } from 'react';
import { steamPath, workshopGroups } from './modpack-workshop-data';
import { ModpackWorkshopDialog, type WorkshopDialog } from './modpack-workshop-dialog';

function WorkshopRow({ name, detail, index, open, remove, confirm }: { name: string; detail: string; index: number; open: boolean; remove: (name: string) => void; confirm: (dialog: WorkshopDialog) => void }) {
    return <div className="mwr" style={index === 2 ? { position: 'relative' } : undefined}>
        <b>{name.startsWith('@') ? <><span className="at">@</span>{name.slice(1)}</> : name}</b><span>{detail}</span>
        {open ? <span /> : <span className="acts">
            {index === 0 ? <button className="ibn gold" title="Update" aria-label={`Update ${name}`} onClick={() => remove(name)}><i className="mi">system_update_alt</i></button> : null}
            <button className={`ibn${index === 1 ? ' del' : ''}`} title={index === 1 ? 'Delete' : 'Uninstall'} aria-label={`${index === 1 ? 'Delete' : 'Uninstall'} ${name}`} onClick={() => confirm({ kind: index === 1 ? 'Delete' : 'Uninstall', name })}><i className="mi">{index === 1 ? 'delete_outline' : 'eject'}</i></button>
        </span>}
        <a className="ibn st" title="Steam Workshop page" aria-label={`Search Steam Workshop for ${name}`} href={`https://steamcommunity.com/workshop/browse/?searchtext=${encodeURIComponent(name)}`}><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d={steamPath} /></svg></a>
        {open ? <><a href="https://steamcommunity.com/sharedfiles/filedetails/?id=450814997"><i className="mi">open_in_new</i>Steam Workshop<b>450814997</b></a><a href="/modpack/releases"><i className="mi">history</i>Added with<b>5.19.0</b></a><a href="/modpack/releases"><i className="mi">update</i>Last updated with<b>5.24.0</b></a></> : null}
    </div>;
}

export function ModpackWorkshop({ info = false, attention = false }: { info?: boolean; attention?: boolean }) {
    const [search, setSearch] = useState('');
    const [removed, setRemoved] = useState<string[]>([]);
    const [retrying, setRetrying] = useState(false);
    const [dialog, setDialog] = useState<WorkshopDialog | null>(null);
    return <div className="p1body">
        <div className="mtb"><div className="inp2"><i className="mi">search</i><input aria-label="Search mods" placeholder="Search mods" value={search} onChange={event => setSearch(event.target.value)} /></div><span className="f" /><a href="/modpack/workshop/install" className="gd"><i className="mi">add</i>Install mod</a></div>
        {attention ? <><div className="mws"><div className="mwh" style={{ '--k': '#ef6b5f' } as CSSProperties}><i />Needs attention<small>2</small></div><div className="pn mwp">{['Jet Pack Mod', 'Zeus Enhanced Extras'].map((name, index) => !removed.includes(name) && <div className="mwr" key={name}><b>{name}</b><span>{index ? retrying ? 'Retrying download' : <span className="er">Download failed: Steam timed out</span> : 'Choose which files to install'}</span><span className="acts">{index ? <><button className="gb" onClick={() => setDialog({ kind: 'error', detail: 'Download failed: Steam timed out' })}>View error</button><button className="gb" onClick={() => setRetrying(true)}>Retry</button></> : <a className="gd" href="/modpack/workshop/intervention">Select files</a>}<button className="ibn" title="Uninstall" aria-label={`Uninstall ${name}`} onClick={() => setDialog({ kind: 'Uninstall', name })}><i className="mi">eject</i></button></span><a className="ibn st" title="Steam Workshop page" href={`https://steamcommunity.com/workshop/browse/?searchtext=${encodeURIComponent(name)}`}><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d={steamPath} /></svg></a></div>)}</div></div><div className="mws"><div className="mwh" style={{ '--k': '#e8913a' } as CSSProperties}><i />In progress<small>1</small></div><div className="pn mwp"><div className="mwr"><b>RHS Compat ACE</b><span>Updating, 64% downloaded</span><span className="acts" /><a className="ibn st" title="Steam Workshop page" href="https://steamcommunity.com/workshop/browse/?searchtext=RHS%20Compat%20ACE"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d={steamPath} /></svg></a></div></div></div></> : null}
        {workshopGroups.map((group, index) => {
            const rows = group.rows.filter(([name]) => name.toLowerCase().includes(search.toLowerCase()) && !removed.includes(name)).map(([name, detail]) => <WorkshopRow key={name} name={name} detail={detail} index={index} open={info && name === '@CBA_A3'} remove={name => setRemoved([...removed, name])} confirm={setDialog} />);
            return <div className="mws" key={group.name}>
                <div className="mwh" style={{ '--k': group.colour } as CSSProperties}><i />{group.name}<small>{group.count}</small></div>
                <div className="pn mwp">{info && index === 2 ? rows.slice(0, 1) : rows}</div>{info && index === 2 ? rows.slice(1) : null}
            </div>;
        })}
        <ModpackWorkshopDialog dialog={dialog} onClose={() => setDialog(null)} onRemove={name => setRemoved(current => [...current, name])} />
    </div>;
}
