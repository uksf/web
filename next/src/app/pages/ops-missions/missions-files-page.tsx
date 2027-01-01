import { useRunning } from '../../../ui/use-running';
import { Pager } from '../../../ui/pager';
import { useEffect, useRef, useState, type CSSProperties, type DragEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icon } from '../../../ops-missions-bits';
import { ConfirmDialog } from '../../../ui/confirm-dialog';
import { useCore } from '../../core-context';
import { mixedUploadMessage } from '../ops-servers/servers-model';
import { usePhone } from '../../shell/use-phone';
import { PageFailed, PageLoading } from '../../states';
import type { MissionFile, MissionReport } from './data';
import { matches, pageSize, readView, sortFiles, useFileRequests, useFileUsage, useMissionFiles, useServersHub, writeView, type FilesView, type SortField } from './files-data';
import { FilesSwitch, PhoneFiles } from './files-phone';
import { FilesTable, GroupedFiles, type RowActions } from './files-table';
import { weekday } from './format';
import { OpsLayout } from './ops-layout';
import { ConfirmDelete } from './parts';
import { queryState } from './states';

const counted = (count: number, noun: string) => count ? [`${count} ${noun}${count === 1 ? '' : 's'}`] : [];

function reportSummary(report: MissionReport) {
    const errors = report.reports.filter(item => item.error).length;
    const parts = [...counted(errors, 'error'), ...counted(report.reports.length - errors, 'warning')];
    return parts.length ? ` with ${parts.join(' and ')}` : '';
}

function Reports({ reports, onDismiss }: { reports: MissionReport[]; onDismiss: (mission: string) => void }) {
    return <div className="reports3">{reports.map(report => {
        const error = report.reports.some(item => item.error);
        const colour = error ? '#e06c5a' : report.reports.length ? '#e8b540' : '#6cbf84';
        const dismiss = <button type="button" className="ib3 icb" aria-label={`Dismiss the report for ${report.mission}`} onClick={() => onDismiss(report.mission)} data-tip="Dismiss"><Icon name="close" /></button>;
        return <div className="bn" style={{ '--c': colour } as CSSProperties} role="status" key={report.mission}>
            <div className="bh"><Icon name={report.reports.length ? 'warning' : 'check_circle'} /><span><b>{`Uploaded ${report.mission}`}</b>{reportSummary(report)}</span><span className="f" />{dismiss}</div>
            {report.reports.length ? <div className="wl">{report.reports.map((item, index) => <div key={index}><b data-feedback-secret>{item.title}</b><span data-feedback-secret>{item.detail}</span></div>)}</div> : null}
        </div>;
    })}</div>;
}

const variant = 'm1 m3 m4';

type ToolbarProps = {
    view: FilesView; counts: [number, number]; uploading: string; onView: (next: Partial<FilesView>) => void; onUpload: () => void;
    openAll?: { allOpen: boolean; toggle: () => void };
};

function Toolbar({ view, counts, uploading, onView, onUpload, openAll }: ToolbarProps) {
    return <div className="mtb">
        <div className="inp3"><Icon name="search" />
            <input className={view.filter ? 'val' : undefined} placeholder="Filter by mission or map" aria-label="Filter by mission or map" value={view.filter}
                onChange={event => onView({ filter: event.target.value, page: 1 })} />
        </div>
        <FilesSwitch archived={view.archived} counts={counts} onView={onView} />
        <button type="button" className={view.grouped ? 'tgl on' : 'tgl'} role="switch" aria-checked={view.grouped} onClick={() => onView({ grouped: !view.grouped })}><Icon name="workspaces" />Group by map</button>
        <span className="f" />
        {openAll ? <button type="button" className="b2" onClick={openAll.toggle}><Icon name={openAll.allOpen ? 'unfold_less' : 'unfold_more'} />{openAll.allOpen ? 'Close all' : 'Open all'}</button> : null}
        {uploading
            ? <button type="button" className="b1" aria-disabled="true" aria-busy="true"><Icon name="upload" />{`Uploading ${uploading}`}</button>
            : <button type="button" className="b1" onClick={onUpload}><Icon name="upload" />Upload missions</button>}
    </div>;
}

function contentScroller() {
    return document.getElementById('main');
}

function scrollContent(top: number) {
    const scroller = contentScroller();
    if (scroller && scroller.scrollHeight > scroller.clientHeight + 1) scroller.scrollTo({ top });
    else window.scrollTo({ top });
}

function fadeRowsUnderBar() {
    const page = document.querySelector<HTMLElement>('.mission-files-page');
    if (!page) return;
    const toolbar = page.querySelector<HTMLElement>('.mtb');
    if (toolbar) page.style.setProperty('--toolbar-height', `${toolbar.offsetHeight}px`);
    const bars = [...page.querySelectorAll('.mtb, :not(.gp3) > .pn.tbl > .tr.th')];
    const barBottom = Math.max(0, ...bars.map(bar => bar.getBoundingClientRect().bottom));
    page.querySelectorAll<HTMLElement>('.rows3').forEach(rows => {
        rows.style.setProperty('--fade-top', `${Math.max(0, Math.round(barBottom - rows.getBoundingClientRect().top))}px`);
    });
}

function useScrolled() {
    const [scrolled, setScrolled] = useState(false);
    useEffect(() => {
        fadeRowsUnderBar();
        const toolbar = document.querySelector('.mission-files-page .mtb');
        if (!toolbar) return;
        const observer = new ResizeObserver(fadeRowsUnderBar);
        observer.observe(toolbar);
        return () => observer.disconnect();
    });
    useEffect(() => {
        const scroller = contentScroller();
        const update = () => {
            setScrolled((scroller?.scrollTop ?? 0) > 100 || window.scrollY > 100);
            fadeRowsUnderBar();
        };
        update();
        scroller?.addEventListener('scroll', update, { passive: true });
        window.addEventListener('scroll', update, { passive: true });
        return () => {
            scroller?.removeEventListener('scroll', update);
            window.removeEventListener('scroll', update);
        };
    }, []);
    return scrolled;
}

export function MissionsFilesPage() {
    const { messages } = useCore();
    const [params, setParams] = useSearchParams();
    const view = readView(params);
    const setView = (next: Partial<FilesView>) => setParams(writeView({ ...view, ...next }), { replace: true });
    const { active, archived, reload } = useMissionFiles();
    const fileUsage = useFileUsage();
    const { usage } = fileUsage;
    const connectionId = useServersHub(() => reload(), reload);
    const requests = useFileRequests(connectionId);
    const { track, running, any } = useRunning();
    const [uploading, setUploading] = useState('');
    const [reports, setReports] = useState<MissionReport[]>([]);
    const [dragging, setDragging] = useState(false);
    const [deleting, setDeleting] = useState<MissionFile | null>(null);
    const [mixed, setMixed] = useState<{ files: File[]; skipped: number } | null>(null);
    const [open, setOpen] = useState<string[]>([]);
    const phone = usePhone();
    const input = useRef<HTMLInputElement>(null);
    const scrolled = useScrolled();
    const fail = (error: unknown) => messages.failed(error instanceof Error ? error.message : 'The request failed');
    const send = (pbos: File[]) => {
        setUploading(pbos.length === 1 ? pbos[0].name.replace(/\.pbo$/i, '') : `${pbos.length} missions`);
        const uploaded = (response: { missionReports: MissionReport[] }) => {
            const fresh = (item: MissionReport) => !response.missionReports.some(next => next.mission === item.mission);
            setReports(current => [...response.missionReports, ...current.filter(fresh)]);
            reload();
        };
        requests.upload(pbos).then(uploaded, fail).finally(() => { setUploading(''); if (input.current) input.current.value = ''; });
    };
    const upload = (files: File[]) => {
        const pbos = files.filter(file => file.name.toLowerCase().endsWith('.pbo'));
        if (!pbos.length) { if (files.length) messages.attention('None of those files are PBO files', { icon: 'block', body: 'Drop .pbo mission files only' }); return; }
        if (pbos.length < files.length) setMixed({ files: pbos, skipped: files.length - pbos.length }); else send(pbos);
    };
    const actions: RowActions = {
        running: (action, file) => running(`${action}:${file.path}`),
        onDownload: file => void track(`download:${file.path}`, requests.download(file.path)).catch(fail),
        onArchive: file => void track(`archive:${file.path}`, view.archived ? requests.restore(file.path) : requests.archive(file.path)).then(reload, fail),
        onDelete: setDeleting
    };
    const confirmDelete = () => {
        if (!deleting) return;
        const { path } = deleting;
        const close = () => setDeleting(current => current?.path === path ? null : current);
        void track(`delete:${path}`, requests.remove(path)).then(() => { close(); reload(); }, error => { close(); fail(error); });
    };
    const onSort = (sort: SortField) => setView({ sort, dir: view.sort === sort ? (view.dir === 'asc' ? 'desc' : 'asc') : sort === 'date' ? 'desc' : 'asc', page: 1 });
    const source = (view.archived ? archived.data : active.data) ?? [];
    const files = sortFiles(source.filter(matches(view.filter)), view.sort, view.dir);
    const lastPage = Math.max(1, Math.ceil(files.length / pageSize));
    const page = Math.min(view.page, lastPage);
    useEffect(() => {
        if (view.archived && !view.grouped && archived.data && view.page > lastPage) {
            setParams(writeView({ ...view, page: lastPage }), { replace: true });
        }
    }, [view.page, view.archived, view.grouped, view.filter, view.sort, view.dir, archived.data, lastPage, setParams]);
    const status = queryState([active, archived], 'Mission files failed to load');
    const usageStatus = fileUsage.failed ? <PageFailed title="Mission usage failed to load" onRetry={fileUsage.retry} />
        : fileUsage.pending ? <PageLoading /> : null;
    if (status || usageStatus || !active.data || !archived.data) return <OpsLayout tab="Missions" family="opm" variant={variant} phoneVariant="p5" status={status || usageStatus} />;
    const paged = view.archived && !view.grouped ? files.slice((page - 1) * pageSize, page * pageSize) : files;
    const using = deleting ? usage.get(deleting.path)?.scheduled : undefined;
    const summary = using ? `${using.mission.title} uses this file` : 'This deletes the mission file from the server';
    const detail = using ? `It is scheduled for ${weekday(new Date(using.mission.scheduledTime))} and cannot launch without a mission file` : 'This cannot be undone';
    const dialog = deleting
        ? <ConfirmDelete title={`Delete ${deleting.path}?`} summary={summary} detail={detail} action="Delete mission file"
            pending={any('delete:')} spin={running(`delete:${deleting.path}`)} onCancel={() => setDeleting(null)} onConfirm={confirmDelete} />
        : null;
    const drop = (event: DragEvent) => { event.preventDefault(); setDragging(false); upload([...event.dataTransfer.files]); };
    const mixedText = mixed && mixedUploadMessage(mixed.files, mixed.skipped);
    const confirmMixed = mixed && mixedText
        ? <ConfirmDialog title={mixedText.title} icon="upload_file" body={`${mixedText.lead}. ${mixedText.detail}`} confirmLabel={mixedText.action} scrim interactive
            onCancel={() => setMixed(null)} onConfirm={() => { send(mixed.files); setMixed(null); }} />
        : null;
    const counts: [number, number] = [active.data.length, archived.data.length];
    const pick = () => input.current?.click();
    const picker = <input ref={input} type="file" accept=".pbo" multiple style={{ display: 'none' }} aria-label="Mission files to upload" onChange={event => upload([...(event.target.files ?? [])])} />;
    const maps = [...new Set(files.map(file => file.map))];
    const allOpen = maps.length > 0 && maps.every(map => open.includes(map));
    const reportList = reports.length ? <Reports reports={reports} onDismiss={mission => setReports(current => current.filter(item => item.mission !== mission))} /> : null;
    if (phone) {
        return <OpsLayout tab="Missions" family="opm" variant={variant} phoneVariant="p5">{reportList}
            <PhoneFiles files={files} usage={usage} view={view} counts={counts} uploading={uploading} onView={setView} onUpload={pick} actions={actions} />
            {picker}{dialog}{confirmMixed}
        </OpsLayout>;
    }
    const toggleMap = (map: string) => setOpen(current => current.includes(map) ? current.filter(item => item !== map) : [...current, map]);
    const dragLeave = (event: DragEvent) => { if (event.currentTarget === event.target) setDragging(false); };
    return <OpsLayout tab="Missions" family="opm" variant={variant}>
        <div className={`p1body mission-files-page${scrolled ? ' is-scrolled' : ''}`} onDragOver={event => { event.preventDefault(); setDragging(true); }} onDragLeave={dragLeave} onDrop={drop}>
            <div className="rel"><div className="ms">
                <Toolbar view={view} counts={counts} uploading={uploading} onView={setView} onUpload={pick} openAll={view.grouped ? { allOpen, toggle: () => setOpen(allOpen ? [] : maps) } : undefined} />
                {picker}
                {reportList}
                {dragging
                    ? <div className="drop" onDragLeave={() => setDragging(false)}><Icon name="upload_file" /><b>Drop missions to upload them</b><span>Only .pbo files upload. Up to 50 MB in total</span></div>
                    : view.grouped
                        ? <GroupedFiles files={files} usage={usage} view={view} actions={actions} onSort={onSort} open={open} onToggle={toggleMap} />
                        : <FilesTable files={paged} usage={usage} view={view} actions={actions} onSort={onSort} />}
                {view.archived && !view.grouped && !dragging ? <div className="files-pager">
                    <Pager page={page - 1} total={files.length} size={pageSize} onPage={target => { setView({ page: target + 1 }); scrollContent(0); }} />
                </div> : null}
            </div>{dialog}{confirmMixed}</div>
            {scrolled ? <button type="button" className="top3" onClick={() => scrollContent(0)}><Icon name="arrow_upward" />Back to top</button> : null}
        </div>
    </OpsLayout>;
}
