import { BusyButton } from '../../../ui/busy-button';
import { useState } from 'react';
import { Icon } from '../../../ops-missions-bits';
import type { MissionFile } from './data';
import type { FilesView, Usage } from './files-data';
import { Last, MapTag, type RowActions } from './files-table';
import { fileSize, shortDate } from './format';
import { useDismiss } from '../../../ui/use-dismiss';
import { Segments } from '../ops-servers/editor-fields';

function RowMenu({ file, archived, actions }: { file: MissionFile; archived: boolean; actions: RowActions }) {
    const [open, setOpen] = useState(false);
    const box = useDismiss<HTMLSpanElement>(open, () => setOpen(false));
    const item = (icon: string, label: string, run: () => void) => <button type="button" role="menuitem" onClick={() => { setOpen(false); run(); }}><Icon name={icon} />{label}</button>;
    return <span className="fmw" ref={box}>
        <BusyButton busy={actions.running('download', file) || actions.running('archive', file)} type="button" className="ib3 icb"
            aria-haspopup="menu" aria-expanded={open} aria-label={`Actions for ${file.name}`} onClick={() => setOpen(!open)} data-tip="Actions"><Icon name="more_vert" /></BusyButton>
        {open ? <span className="fmenu" role="menu" aria-label={`Actions for ${file.name}`}>
            {item('download', 'Download', () => actions.onDownload(file))}
            {item(archived ? 'unarchive' : 'archive', archived ? 'Restore' : 'Archive', () => actions.onArchive(file))}
            {item('delete_outline', 'Delete', () => actions.onDelete(file))}
        </span> : null}
    </span>;
}

const fileViews = ['active', 'archived'] as const;

export function FilesSwitch({ archived, counts, onView }: { archived: boolean; counts: [number, number]; onView: (next: Partial<FilesView>) => void }) {
    const names = [<>Active <small>{counts[0]}</small></>, <>Archived <small>{counts[1]}</small></>];
    const pick = (value: (typeof fileViews)[number]) => onView({ archived: value === 'archived', page: 1 });
    return <Segments label="Mission files" options={fileViews} names={names} value={archived ? 'archived' : 'active'} onChange={pick} />;
}

type PhoneFilesProps = {
    files: MissionFile[]; usage: Map<string, Usage>; view: FilesView; counts: [number, number]; uploading: string;
    onView: (next: Partial<FilesView>) => void; onUpload: () => void; actions: RowActions;
};

export function PhoneFiles({ files, usage, view, counts, uploading, onView, onUpload, actions }: PhoneFilesProps) {
    return <div className="qo"><div className="qm3">
        <div className="inp3"><Icon name="search" />
            <input className={view.filter ? 'val' : undefined} placeholder="Filter by mission or map" aria-label="Filter by mission or map" value={view.filter}
                onChange={event => onView({ filter: event.target.value, page: 1 })} />
        </div>
        <div className="row3">
            <FilesSwitch archived={view.archived} counts={counts} onView={onView} />
            <span className="f" />
            <BusyButton busy={!!uploading} type="button" className="b1" onClick={onUpload}><Icon name="upload" />Upload</BusyButton>
        </div>
        {files.length ? <div className="ml3">{files.map(file => <div className="lrow s74 p2 mr3" key={file.path} data-testid="file-row">
            <div><b className="nm">{file.name}</b><span className="mm3"><MapTag map={file.map} /><span>{`${shortDate(file.lastModified)} · ${fileSize(file.size)}`}</span></span><Last usage={usage.get(file.path)} /></div>
            <RowMenu file={file} archived={view.archived} actions={actions} />
        </div>)}</div> : <div className="empty3"><Icon name={view.filter ? 'search_off' : 'folder_off'} /><b>{view.filter ? `No missions match "${view.filter}"` : view.archived ? 'No archived missions' : 'No active missions'}</b></div>}
    </div></div>;
}
