import { useRef, useState } from 'react';
import { Icon } from '../../../ops-missions-bits';
import type { MissionFile } from './data';
import type { FilesView, Usage } from './files-data';
import { Last, MapTag, type RowActions } from './files-table';
import { fileSize, shortDate } from './format';
import { useDismiss } from './pickers';

function RowMenu({ file, archived, actions }: { file: MissionFile; archived: boolean; actions: RowActions }) {
    const [open, setOpen] = useState(false);
    const box = useRef<HTMLSpanElement>(null);
    useDismiss(open, () => setOpen(false), box);
    const item = (icon: string, label: string, run: () => void) => <button type="button" role="menuitem" onClick={() => { setOpen(false); run(); }}><Icon name={icon} />{label}</button>;
    return <span className="fmw" ref={box}>
        <button type="button" className="ib3" aria-haspopup="menu" aria-expanded={open} aria-label={`Actions for ${file.name}`} onClick={() => setOpen(!open)}><Icon name="more_vert" /></button>
        {open ? <span className="fmenu" role="menu" aria-label={`Actions for ${file.name}`}>
            {item('download', 'Download', () => actions.onDownload(file))}
            {item(archived ? 'unarchive' : 'archive', archived ? 'Restore' : 'Archive', () => actions.onArchive(file))}
            {item('delete_outline', 'Delete', () => actions.onDelete(file))}
        </span> : null}
    </span>;
}

export function PhoneFiles({ files, usage, view, counts, uploading, onView, onUpload, actions }: { files: MissionFile[]; usage: Map<string, Usage>; view: FilesView; counts: [number, number]; uploading: string; onView: (next: Partial<FilesView>) => void; onUpload: () => void; actions: RowActions }) {
    const segment = (archived: boolean, label: string, count: number) => {
        const on = view.archived === archived;
        const pick = () => onView({ archived, page: 1 });
        return <span className={on ? 'on' : ''} role="radio" aria-checked={on} tabIndex={on ? 0 : -1} onClick={pick} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); pick(); } }}>{label} <small>{count}</small></span>;
    };
    return <div className="qo"><div className="qm3">
        <div className="inp3"><Icon name="search" /><input className={view.filter ? 'val' : undefined} placeholder="Filter by mission or map" aria-label="Filter by mission or map" value={view.filter} onChange={event => onView({ filter: event.target.value, page: 1 })} /></div>
        <div className="row3">
            <span className="seg3" role="radiogroup" aria-label="Mission files">{segment(false, 'Active', counts[0])}{segment(true, 'Archived', counts[1])}</span>
            <span className="f" />
            <button type="button" className="b1" disabled={!!uploading} onClick={onUpload}><Icon name={uploading ? 'autorenew' : 'upload'} />{uploading ? 'Uploading' : 'Upload'}</button>
        </div>
        {files.length ? <div className="ml3">{files.map(file => <div className="mr3" key={file.path} data-testid="file-row">
            <div><b className="nm">{file.name}</b><span className="mm3"><MapTag map={file.map} /><span>{`${shortDate(file.lastModified)} · ${fileSize(file.size)}`}</span></span><Last usage={usage.get(file.path)} /></div>
            <RowMenu file={file} archived={view.archived} actions={actions} />
        </div>)}</div> : <div className="empty3"><Icon name={view.filter ? 'search_off' : 'folder_off'} /><b>{view.filter ? `No missions match "${view.filter}"` : view.archived ? 'No archived missions' : 'No active missions'}</b></div>}
    </div></div>;
}
