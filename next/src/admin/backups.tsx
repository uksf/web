import { type CSSProperties, useState } from 'react';
import { backupEntries, backupRuns, backupTree, type Folder } from './backup-fixture';
import '../ui/admin-backups.css';

export type BackupState = 'browse' | 'running' | 'failed' | 'no-runs' | 'add-rule';

const white = { color: '#f5f0e6' } as CSSProperties;

function Runs({ state }: { state?: BackupState }) {
    if (state === 'no-runs') return <div className="pn lt rt"><div className="est"><i className="mi">history</i><b>No backup runs yet</b><span>Run backup now starts the first one</span></div></div>;
    const failed = state === 'failed' ? [<div className="rw fail tall" key="failed"><i className="mi bad">error</i><span className="mono">27 Oct 2026, 03:59</span><span className="mono" style={white}>uksf-backup-20261027-025959.zip.enc</span><span>983 files</span><span>1,679.4 MB</span><i className="mi">cloud_off</i><span className="er">Google Drive upload failed: invalid_grant</span></div>] : [];
    return <div className="pn lt rt">{failed}{backupRuns.map(([at, file, files, size]) => <div className="rw" key={file}><i className="mi ok">check_circle</i><span className="mono">{at}</span><span className="mono" style={white}>{file}</span><span>{files}</span><span>{size}</span><i className="mi">cloud_done</i></div>)}</div>;
}

function Tree({ folders, depth, open, toggle, path }: { folders: Folder[]; depth: number; open: string[]; toggle: (path: string) => void; path: string }) {
    return <>{folders.map(([name, children]) => {
        const here = path + name;
        const expanded = open.includes(here);
        const indent = depth ? { paddingLeft: 8 + depth * 20 } : undefined;
        return [<div className="tr2" style={indent} key={here}><button type="button" className="mi" aria-expanded={expanded} aria-label={`${expanded ? 'Collapse' : 'Expand'} ${name}`} onClick={() => toggle(here)}>{expanded ? 'expand_more' : 'chevron_right'}</button><i className="mi">folder</i><span>{name}</span><span className="f" /><button type="button" className="mi" aria-label={`Back up ${name}`}>add_circle_outline</button></div>,
            expanded && children ? <Tree folders={children} depth={depth + 1} open={open} toggle={toggle} path={`${here}/`} key={`${here}/`} /> : null];
    })}</>;
}

function Toggle({ label }: { label: string }) {
    const [on, setOn] = useState(true);
    return <button type="button" className="chk2" role="switch" aria-checked={on} onClick={() => setOn(!on)}><span className={on ? 'tg2' : 'tg2 off'} />{label}</button>;
}

function Check({ label }: { label: string }) {
    const [on, setOn] = useState(true);
    return <button type="button" className="chk2" role="checkbox" aria-checked={on} onClick={() => setOn(!on)}><i className="mi">{on ? 'check_box' : 'check_box_outline_blank'}</i>{label}</button>;
}

function RuleInput() {
    const [value, setValue] = useState('');
    return <div className="addr"><div className="inp2"><input className={value ? 'val' : 'ph'} placeholder="*.Arma3Profile or !DevRun_*" aria-label="New rule" value={value} onChange={event => setValue(event.target.value)} /></div><small>*.Arma3Profile keeps only those files. !DevRun_* leaves them out. Press Enter to add</small></div>;
}

function Entries({ adding }: { adding?: string }) {
    const [open, setOpen] = useState(adding);
    return <div className="pn bp bk2"><h3>{`Backed up (${backupEntries.length})`}</h3>{backupEntries.map(entry => <div className="en" key={entry.path}>
        <div className="erow"><i className="mi">folder</i><span className="mono">{entry.path}</span><span className="f" /><button type="button" className="mi dlx" aria-label={`Stop backing up ${entry.path}`}>delete_outline</button></div>
        <div className="erow" style={{ gap: 20 }}><Toggle label="In the nightly run" /><Check label="Include subfolders" /></div>
        {entry.rules ? <div className="rln"><span>{entry.rules.keep ? 'Keep only' : 'Leave out'}</span><div className="ru">{entry.rules.patterns.map(pattern => <span className={entry.rules?.keep ? 'rl' : 'rl x'} key={pattern}>{pattern}<button type="button" className="mi" aria-label={`Remove ${pattern}`}>close</button></span>)}</div></div> : null}
        {open === entry.path ? <RuleInput /> : <button type="button" className="tlk" onClick={() => setOpen(entry.path)}><i className="mi">add</i>Add rule</button>}
    </div>)}</div>;
}

export function BackupsPage({ state }: { state?: BackupState }) {
    const [open, setOpen] = useState(state === 'browse' ? ['C:\\', 'C:\\/Server', 'C:\\/Server/Arma'] : []);
    const toggle = (path: string) => setOpen(open.includes(path) ? open.filter(item => item !== path) : [...open, path]);
    const running = state === 'running';
    return <>
        <div className="bh">{running ? <><button type="button" className="gd" style={{ opacity: 0.55 }} aria-disabled="true">Running…</button><span className="spin2" role="status" aria-label="Backup running" /></> : <button type="button" className="gd">Run backup now</button>}<button type="button" className="ib" aria-label="Refresh"><i className="mi">refresh</i></button></div>
        <div className="ar">Recent runs</div><Runs state={state} />
        <div className="ar">What is backed up</div>
        <div className="bc"><div className="pn bp"><h3>Browse</h3><Tree folders={backupTree} depth={0} open={open} toggle={toggle} path="" /><div style={{ height: 8 }} /></div><Entries adding={state === 'add-rule' ? 'C:\\Server\\Arma\\Profiles' : undefined} /></div>
    </>;
}
