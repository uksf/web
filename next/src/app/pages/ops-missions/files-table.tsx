import { BusyButton } from '../../../ui/busy-button';
import { Chevron, Expand } from '../../../ui/expand';
import type { CSSProperties } from 'react';
import { Icon, Pill } from '../../../ops-missions-bits';
import type { MissionFile } from './data';
import type { FilesView, SortField, Usage } from './files-data';
import { fileSize, mapColour, mapLabel, shortDate, weekday } from './format';

export type FileAction = 'download' | 'archive';
export type RowActions = { running: (action: FileAction, file: MissionFile) => boolean; onDownload: (file: MissionFile) => void; onArchive: (file: MissionFile) => void; onDelete: (file: MissionFile) => void };

const columns = (withMap: boolean): CSSProperties => ({ gridTemplateColumns: withMap ? '140px 1fr 90px 160px 360px 120px' : '1fr 90px 160px 360px 120px' });

export function MapTag({ map }: { map: string }) {
    return <span className="mp" style={{ '--c': mapColour(map) } as CSSProperties}><i />{mapLabel(map)}</span>;
}

export function Last({ usage }: { usage?: Usage }) {
    const played = usage?.played?.mission;
    const scheduled = usage?.scheduled?.mission;
    return <span className="lp">
        {played ? <span>{weekday(new Date(played.scheduledTime))}</span> : <span className="np">Not played</span>}
        {scheduled ? <Pill status="Scheduled" label={`${scheduled.title} · ${weekday(new Date(scheduled.scheduledTime))}`} /> : played ? <Pill status="Complete" label={played.title} /> : null}
    </span>;
}

function Row({ file, usage, withMap, archived, actions }: { file: MissionFile; usage?: Usage; withMap: boolean; archived: boolean; actions: RowActions }) {
    return <div className="lrow s42 p3 tr" style={columns(withMap)} data-testid="file-row">
        {withMap ? <span><MapTag map={file.map} /></span> : null}
        <span className="nm">{file.name}</span><span className="dim size">{fileSize(file.size)}</span><span className="mono">{shortDate(file.lastModified)}</span>
        <Last usage={usage} />
        <span className="acts3">
            <BusyButton busy={actions.running('download', file)} type="button" className="ib3 icb" aria-label={`Download ${file.name}`} title="Download" onClick={() => actions.onDownload(file)}><Icon name="download" /></BusyButton>
            <BusyButton busy={actions.running('archive', file)} type="button" className="ib3 icb" aria-label={`${archived ? 'Restore' : 'Archive'} ${file.name}`}
                title={archived ? 'Restore' : 'Archive'} onClick={() => actions.onArchive(file)}>
                <Icon name={archived ? 'unarchive' : 'archive'} /></BusyButton>
            <button type="button" className="ib3 icb" aria-label={`Delete ${file.name}`} title="Delete" onClick={() => actions.onDelete(file)}><Icon name="delete_outline" className="dlx" /></button>
        </span>
    </div>;
}

function Head({ withMap, view, onSort }: { withMap: boolean; view: FilesView; onSort: (sort: SortField) => void }) {
    const cell = (field: SortField, label: string) => {
        const on = view.sort === field;
        return <button type="button" className={on ? 'so' : ''} aria-sort={on ? (view.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
            onClick={() => onSort(field)}>{label}
            {on ? <Icon name={view.dir === 'asc' ? 'arrow_upward' : 'arrow_downward'} /> : null}</button>;
    };
    return <div className="tr th" style={columns(withMap)}>{withMap ? cell('map', 'Map') : null}{cell('name', 'Mission')}<span className="size">Size</span>{cell('date', 'Uploaded')}<span>Last played</span><span /></div>;
}

export function FilesTable({ files, usage, view, actions, onSort, withMap = true }: { files: MissionFile[]; usage: Map<string, Usage>; view: FilesView; actions: RowActions; onSort: (sort: SortField) => void; withMap?: boolean }) {
    const rows = files.length ? files.map(file => <Row file={file} usage={usage.get(file.path)} withMap={withMap} archived={view.archived} actions={actions} key={file.path} />)
        : view.filter
            ? <div className="empty3"><Icon name="search_off" /><b>{`No missions match "${view.filter}"`}</b><span>Try a mission name or a map</span></div>
            : <div className="empty3"><Icon name="folder_off" /><b>{view.archived ? 'No archived missions' : 'No active missions'}</b><span>{view.archived ? 'Archived missions show here' : 'Upload a .pbo to add one'}</span></div>;
    return <div className="pn tbl list-rows" aria-label={view.archived ? 'Archived mission files' : 'Active mission files'}>
        <Head withMap={withMap} view={view} onSort={onSort} />
        <div className="rows3">{rows}</div>
    </div>;
}

export function GroupedFiles({ files, usage, view, actions, onSort, open, onToggle }:
    { files: MissionFile[]; usage: Map<string, Usage>; view: FilesView; actions: RowActions; onSort: (sort: SortField) => void;
    open: string[]; onToggle: (map: string) => void }) {
    const maps = [...new Set(files.map(file => file.map))].sort((a, b) => a.localeCompare(b));
    if (!maps.length) return <FilesTable files={[]} usage={usage} view={view} actions={actions} onSort={onSort} />;
    return <div className="fold3">{maps.map(map => {
        const rows = files.filter(file => file.map === map);
        const latest = rows.reduce((best, file) => Date.parse(file.lastModified) > Date.parse(best.lastModified) ? file : best, rows[0]);
        const expanded = open.includes(map);
        const head = <button type="button" className="fh3" aria-expanded={expanded} onClick={() => onToggle(map)}>
            <Chevron open={expanded} side /><MapTag map={map} /><small>{rows.length}</small>
            <span className="f" /><span className="dim">{`Last upload ${shortDate(latest.lastModified)}`}</span></button>;
        return <div className={expanded ? 'gp3' : undefined} key={map}>{head}<Expand open={expanded}><FilesTable files={rows} usage={usage} view={view} actions={actions} onSort={onSort} withMap={false} /></Expand></div>;
    })}</div>;
}
