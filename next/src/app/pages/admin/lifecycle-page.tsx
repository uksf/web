import { SkeletonOf } from '../../skeleton';
import { Chevron, Expand } from '../../../ui/expand';
import { useEffect, useRef, useState } from 'react';
import { useHub } from '../../hubs';
import { useApiQuery } from '../../query';
import { useMedia } from '../../shell/use-phone';
import { PageFailed } from '../../states';
import { AdminPage } from './admin-layout';
import { fullStamp } from './format';
import { lifecycleRow, type LifecycleRow, type Producer, type ServerLifecycle } from './lifecycle-model';
import '../../../ui/admin-lifecycle.css';

const pollMs = 10_000;
const pushSettleMs = 1_000;

function useLifecycle() {
    const query = useApiQuery<ServerLifecycle[]>('/gameservers/lifecycle', { staleTime: 0, refetchInterval: pollMs, meta: { ownRefreshError: true } });
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);
    const fetching = useRef(false);
    fetching.current = query.isFetching;
    const pushed = () => {
        if (timer.current) return;
        timer.current = setTimeout(() => {
            timer.current = undefined;
            if (fetching.current) pushed();
            else void query.refetch();
        }, pushSettleMs);
    };
    useHub('servers', { ReceiveLifecycleChanged: pushed, ReceiveServerUpdate: pushed, ReceiveServersUpdate: pushed }, pushed);
    return query;
}

function ProducerRow({ producer }: { producer: Producer }) {
    return <div className="lc-p"><span className="role">{producer.name}</span><span>{producer.seal}</span><span className="meta">{producer.upload}</span><span className="mono">{producer.at}</span></div>;
}

function ProducerSection({ title, producers }: { title: string; producers: Producer[] }) {
    return producers.length ? <><div className="lc-xl">{title}</div>{producers.map(producer => <div className="lc-xr" key={producer.key}><span className="role">{producer.name}</span><span>{producer.seal}</span><span className="lc-quiet">{producer.upload}</span><span className="mono">{producer.at}</span></div>)}</> : null;
}

function Summary({ row }: { row: LifecycleRow }) {
    if (!row.reports) return <>
        <div className="lc-note"><span className="lc-quiet">{row.unreported.length ? 'Producers not reported by this modpack. Uploads, not reported present:' : 'Producers not reported by this modpack'}</span></div>
        {row.unreported.map(producer => <ProducerRow producer={producer} key={producer.key} />)}
        <div className="lc-note"><span className="lc-quiet">Run and phase history: not reported</span></div>
    </>;
    if (!row.active.length) return <div className="lc-p"><span className="role">Producers</span><span className="lc-quiet">none known</span></div>;
    return <>{row.active.map(producer => <ProducerRow producer={producer} key={producer.key} />)}</>;
}

function Detail({ row }: { row: LifecycleRow }) {
    return <div className="lc-detail">
        <div className="lc-xl">Run</div>
        <div className="lc-xr run"><span className={row.run ? 'mono' : 'lc-quiet'}>{row.run || 'not reported'}</span></div>
        <div className="lc-xl">Phase history</div>
        {row.phases.length ? row.phases.map((phase, index) => {
            const tone = phase.current && row.stopping ? 'lc-warn' : '';
            return <div className="lc-xr ph" key={index}><span className={tone}>{phase.label}</span><span className="mono">{phase.at}</span>{phase.current ? <span className={tone}>current</span> : null}</div>;
        }) : <div className="lc-xr run"><span className="lc-quiet">not reported</span></div>}
        {row.active.length ? <ProducerSection title="Producers" producers={row.active} /> : <><div className="lc-xl">Producers</div><div className="lc-xr run"><span className="lc-quiet">{row.reports ? 'none known' : 'not reported'}</span></div></>}
        <ProducerSection title="Departed" producers={row.departed} />
        <ProducerSection title="Uploads, not reported present" producers={row.unreported} />
    </div>;
}

function ServerRow({ row, open, onToggle }: { row: LifecycleRow; open: boolean; onToggle: () => void }) {
    return <div data-server={row.id}>
        <button type="button" className={row.stuck ? 'lc-grid lc-r lc-stuck' : 'lc-grid lc-r'} aria-expanded={open} onClick={onToggle}>
            <span className="cell lc-name"><b>{row.name}</b>{row.stuck ? <span className="lc-chip">Stuck</span> : null}</span>
            <span className="cell"><b className={row.process.tone}>{row.process.text}</b><small>{row.processDetail}</small></span>
            <span className="cell"><b className={row.phase.tone}>{row.phase.text}</b><small className={row.goal.tone}>{row.goal.text}</small></span>
            <span className="cell"><b className={row.save.tone}>{[row.save.text, row.saveAt].filter(Boolean).join(', ')}</b><small>{[row.stored, row.storedIn].filter(Boolean).join(', ')}</small></span>
            <span className="cell"><b title={row.mission}>{row.mission}</b><small>{row.sessionDetail}</small></span>
            <Chevron open={open} className="lc-go" />
        </button>
        {row.stopNote ? <div className="lc-note lc-warn"><i className="mi lc-warn" aria-hidden="true">schedule</i><span>{row.stopNote}</span>{row.stuckNote ? <span className="lc-quiet">{row.stuckNote}</span> : null}</div> : null}
        <Expand open={open}><Detail row={row} /></Expand><Expand open={!open}><Summary row={row} /></Expand>
    </div>;
}

function Table({ rows }: { rows: LifecycleRow[] }) {
    const [open, setOpen] = useState<string[]>([]);
    const toggle = (id: string) => setOpen(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
    return <div className="pn lc-panel">
        <div className="lc-grid lc-h"><span>Server</span><span>Process</span><span>Phase</span><span>Last save</span><span>Session</span><span /></div>
        {rows.map(row => <ServerRow row={row} open={open.includes(row.id)} onToggle={() => toggle(row.id)} key={row.id} />)}
    </div>;
}

function Two({ title, detail, tone = '' }: { title: string; detail: string; tone?: string }) {
    return detail ? <div className="lc-two"><b className={tone}>{title}</b><span>{detail}</span></div> : <div className="lc-one"><span className={tone}>{title}</span></div>;
}

function Card({ row }: { row: LifecycleRow }) {
    const producers = row.reports ? row.active : row.unreported;
    const stored = [row.stored, row.storedIn].filter(Boolean).join(', ');
    const saveTitle = row.save.text === 'failed' ? 'save failed' : row.save.text;
    return <div className={row.stuck ? 'lc-card stuck' : 'lc-card'} data-server={row.id}>
        <div className="lc-ch"><div className="lc-top"><b>{row.name}</b>{row.stuck ? <span className="lc-chip">Stuck</span> : null}</div><span className={row.phase.tone || 'lc-quiet'}>{row.phase.text}</span><span>{`${row.process.text} · ${row.processDetail}`}</span></div>
        <div className="lc-one"><span className={row.goal.tone || (row.stopping ? 'lc-warn' : '')}>{row.goal.text}</span></div>
        {row.stopNote ? <div className="lc-one"><span className="lc-warn">{row.stopNote}</span></div> : null}
        {row.saveAt ? <><Two title={saveTitle} detail={row.saveAt} tone={row.save.tone} /><Two title={row.stored} detail={row.storedIn} /></> : <Two title={saveTitle} detail={stored} tone={row.save.tone} />}
        {row.mission === 'none' ? <div className="lc-one"><span className="lc-quiet">{row.sessionDetail}</span></div> : <Two title={row.mission} detail={row.sessionDetail} />}
        {producers.length ? producers.map(producer => <Two title={`${producer.name} · ${producer.seal} · ${producer.upload}`} detail={producer.at} key={producer.key} />)
            : <div className="lc-one"><span className="lc-quiet">{row.reports ? 'Producers: none known' : 'Producers: not reported'}</span></div>}
    </div>;
}

function Updated({ at, cards }: { at: number; cards: boolean }) {
    const updated = at ? fullStamp(at) : '';
    if (cards) return <div className="lc-upd">{updated ? <span>Updated <span className="mono">{updated}</span></span> : <span className="lc-quiet">Waiting for the first report</span>}<span className="f" /><span>every 10 s</span></div>;
    return <div className="lc-upd"><span>Live from server pushes, refreshed every 10 s</span><span className="f" />{updated ? <span className="mono">{`Updated ${updated}`}</span> : <span className="lc-quiet">Waiting for the first report</span>}</div>;
}

export function LifecyclePage() {
    const cards = useMedia('(max-width: 1279px)');
    const query = useLifecycle();
    if (query.isError && !query.data) return <AdminPage tab="Lifecycle"><PageFailed title="Lifecycle did not load" detail={query.error.statusCode ? query.error.error : undefined} onRetry={() => query.refetch()} /></AdminPage>;
    const rows = query.data?.map(server => lifecycleRow(server, query.dataUpdatedAt));
    return <AdminPage tab="Lifecycle" body="lc-page">
        {query.isError ? <div className="lc-err" role="alert"><i className="mi" aria-hidden="true">error</i><span>Failed to load lifecycle</span></div> : null}
        <Updated at={query.dataUpdatedAt} cards={cards} />
        {!rows ? <SkeletonOf shape="list" />
            : !rows.length ? <div className="pn lc-panel"><div className="lc-load">No servers</div></div>
            : cards ? <div className="lc-cards">{rows.map(row => <Card row={row} key={row.id} />)}</div> : <Table rows={rows} />}
    </AdminPage>;
}
