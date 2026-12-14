import { useEffect, useRef, useState, type CSSProperties, type DragEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icon } from '../../../ops-missions-bits';
import { useCore } from '../../core-context';
import type { MissionFile, MissionReport } from './data';
import { matches, pageSize, readView, sortFiles, useFileRequests, useFileUsage, useMissionFiles, useServersHub, writeView, type FilesView, type SortField } from './files-data';
import { FilesTable, GroupedFiles, Pages, type RowActions } from './files-table';
import { weekday } from './format';
import { OpsLayout } from './ops-layout';
import { ConfirmDelete } from './parts';
import { queryState } from './states';

function Reports({ reports, onDismiss }: { reports: MissionReport[]; onDismiss: (mission: string) => void }) {
    return <div className="reports3">{reports.map(report => {
        const error = report.reports.some(item => item.error);
        return <div className="bn" style={{ '--c': error ? '#e06c5a' : report.reports.length ? '#e8b540' : '#6cbf84' } as CSSProperties} role="status" key={report.mission}>
            <div className="bh"><Icon name={report.reports.length ? 'warning' : 'check_circle'} /><span><b>{`Uploaded ${report.mission}`}</b>{report.reports.length ? ` with ${report.reports.length} ${report.reports.length === 1 ? 'warning' : 'warnings'}` : ''}</span><span className="f" /><button type="button" className="ib3" aria-label={`Dismiss the report for ${report.mission}`} onClick={() => onDismiss(report.mission)}><Icon name="close" /></button></div>
            {report.reports.length ? <div className="wl">{report.reports.map((item, index) => <div key={index}><b>{item.title}</b><span>{item.detail}</span></div>)}</div> : null}
        </div>;
    })}</div>;
}

function Toolbar({ view, counts, uploading, onView, onUpload }: { view: FilesView; counts: [number, number]; uploading: string; onView: (next: Partial<FilesView>) => void; onUpload: () => void }) {
    const segment = (archived: boolean, label: string, count: number) => <button type="button" className={view.archived === archived ? 'on' : ''} role="radio" aria-checked={view.archived === archived} onClick={() => onView({ archived, page: 1 })}>{label} <small>{count}</small></button>;
    return <div className="mtb">
        <div className="inp3"><Icon name="search" /><input className={view.filter ? 'val' : undefined} placeholder="Filter by mission or map" aria-label="Filter by mission or map" value={view.filter} onChange={event => onView({ filter: event.target.value, page: 1 })} /></div>
        <span className="seg3" role="radiogroup" aria-label="Mission files">{segment(false, 'Active', counts[0])}{segment(true, 'Archived', counts[1])}</span>
        <button type="button" className={view.grouped ? 'tgl on' : 'tgl'} role="switch" aria-checked={view.grouped} onClick={() => onView({ grouped: !view.grouped })}><Icon name="workspaces" />Group by map</button>
        <span className="f" />
        {uploading
            ? <button type="button" className="b1 busy" aria-disabled="true"><Icon name="autorenew" className="spin" />{`Uploading ${uploading}`}</button>
            : <button type="button" className="b1" onClick={onUpload}><Icon name="upload" />Upload missions</button>}
    </div>;
}

function useScrolled() {
    const [scrolled, setScrolled] = useState(false);
    useEffect(() => {
        const update = () => setScrolled(window.scrollY > 100);
        update();
        window.addEventListener('scroll', update, { passive: true });
        return () => window.removeEventListener('scroll', update);
    }, []);
    return scrolled;
}

export function MissionsFilesPage() {
    const { messages } = useCore();
    const [params, setParams] = useSearchParams();
    const view = readView(params);
    const setView = (next: Partial<FilesView>) => setParams(writeView({ ...view, ...next }), { replace: true });
    const { active, archived, reload } = useMissionFiles();
    const usage = useFileUsage();
    const connectionId = useServersHub(() => reload(), reload);
    const requests = useFileRequests(connectionId);
    const [uploading, setUploading] = useState('');
    const [reports, setReports] = useState<MissionReport[]>([]);
    const [dragging, setDragging] = useState(false);
    const [deleting, setDeleting] = useState<MissionFile | null>(null);
    const [busy, setBusy] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    const scrolled = useScrolled();
    const fail = (error: unknown) => messages.show(error instanceof Error ? error.message : 'The request failed');
    const upload = (files: File[]) => {
        const pbos = files.filter(file => file.name.toLowerCase().endsWith('.pbo'));
        if (!pbos.length) { if (files.length) messages.show('None of those files are PBO files'); return; }
        if (pbos.length < files.length) messages.show(`Only .pbo files upload. Skipped ${files.length - pbos.length} other ${files.length - pbos.length === 1 ? 'file' : 'files'}`);
        setUploading(pbos.length === 1 ? pbos[0].name.replace(/\.pbo$/i, '') : `${pbos.length} missions`);
        requests.upload(pbos).then(response => { setReports(current => [...response.missionReports, ...current.filter(item => !response.missionReports.some(next => next.mission === item.mission))]); reload(); }, fail).finally(() => { setUploading(''); if (input.current) input.current.value = ''; });
    };
    const actions: RowActions = {
        onDownload: file => void requests.download(file.path).catch(fail),
        onArchive: file => void (view.archived ? requests.restore(file.path) : requests.archive(file.path)).then(reload, fail),
        onDelete: setDeleting
    };
    const confirmDelete = () => {
        if (!deleting) return;
        setBusy(true);
        requests.remove(deleting.path).then(() => { setDeleting(null); reload(); }, error => { setDeleting(null); fail(error); }).finally(() => setBusy(false));
    };
    const onSort = (sort: SortField) => setView({ sort, dir: view.sort === sort ? (view.dir === 'asc' ? 'desc' : 'asc') : sort === 'date' ? 'desc' : 'asc', page: 1 });
    const status = queryState([active, archived], 'Mission files failed to load');
    if (status || !active.data || !archived.data) return <OpsLayout tab="Missions" family="opm" variant="m1" status={status} />;
    const source = view.archived ? archived.data : active.data;
    const files = sortFiles(source.filter(matches(view.filter)), view.sort, view.dir);
    const paged = view.archived && !view.grouped ? files.slice((view.page - 1) * pageSize, view.page * pageSize) : files;
    const using = deleting ? usage.get(deleting.path)?.scheduled : undefined;
    const dialog = deleting ? <ConfirmDelete title={`Delete ${deleting.path}?`} summary={using ? `${using.mission.title} uses this file` : 'This deletes the mission file from the server'} detail={using ? `It is scheduled for ${weekday(new Date(using.mission.scheduledTime))} and cannot launch without a mission file` : 'This cannot be undone'} action="Delete mission file" pending={busy} onCancel={() => setDeleting(null)} onConfirm={confirmDelete} /> : null;
    const drop = (event: DragEvent) => { event.preventDefault(); setDragging(false); upload([...event.dataTransfer.files]); };
    return <OpsLayout tab="Missions" family="opm" variant="m1">
        <div className={`p1body mission-files-page${scrolled ? ' is-scrolled' : ''}`} onDragOver={event => { event.preventDefault(); setDragging(true); }} onDragLeave={event => { if (event.currentTarget === event.target) setDragging(false); }} onDrop={drop}>
            <div className="rel"><div className="ms">
                <Toolbar view={view} counts={[active.data.length, archived.data.length]} uploading={uploading} onView={setView} onUpload={() => input.current?.click()} />
                <input ref={input} type="file" accept=".pbo" multiple hidden aria-label="Mission files to upload" onChange={event => upload([...(event.target.files ?? [])])} />
                {reports.length ? <Reports reports={reports} onDismiss={mission => setReports(current => current.filter(item => item.mission !== mission))} /> : null}
                {dragging
                    ? <div className="drop" onDragLeave={() => setDragging(false)}><Icon name="upload_file" /><b>Drop missions to upload them</b><span>Only .pbo files upload. Up to 50 MB in total</span></div>
                    : view.grouped ? <GroupedFiles files={files} usage={usage} view={view} actions={actions} onSort={onSort} /> : <FilesTable files={paged} usage={usage} view={view} actions={actions} onSort={onSort} />}
                {view.archived && !view.grouped && !dragging ? <Pages page={view.page} total={files.length} size={pageSize} onPage={page => { setView({ page }); window.scrollTo({ top: 0 }); }} /> : null}
            </div>{dialog}</div>
            {scrolled ? <button type="button" className="top3" onClick={() => window.scrollTo({ top: 0 })}><Icon name="arrow_upward" />Back to top</button> : null}
        </div>
    </OpsLayout>;
}
