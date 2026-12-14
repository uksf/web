import { useState } from 'react';
import { useApiQuery } from '../../query';
import { PageFailed, PageLoading } from '../../states';
import type { Layout } from './admin-layout';
import { longDate } from './format';
import { duration, historyCharts, peakText } from './resource-history-model';
import { momentTime, Plot } from './resource-plot';
import { coreCount, mib, orderedArma, percent, ruleName, runLabel, type ArmaSample, type ResourceEvent, type ResourceHistory, type ResourceRun, type ResourceSample } from './resource-model';
import { processColumns, ResourceTable, type Column } from './resource-tables';

export type Range = { from: number; to: number };

const eventPaddingMs = 5 * 60 * 1000;
const iso = (at: number) => encodeURIComponent(new Date(at).toISOString());
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export const zoomTo = (event: ResourceEvent, now: number): Range => ({ from: Date.parse(event.start) - eventPaddingMs, to: (event.end ? Date.parse(event.end) : now) + eventPaddingMs });

function span(range: Range): string {
    const minutes = Math.round((range.to - range.from) / 60000);
    const length = minutes >= 60 ? `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}` : `${minutes} min`;
    return `${longDate(new Date(range.from))} – ${clock.format(new Date(range.to))} (${length})`;
}

export function AlertCounts({ events }: { events: ResourceEvent[] }) {
    const red = events.filter(event => event.level === 'red').length;
    return <><span className={red ? 'pl red' : 'pl grey'}>{`${red} red`}</span>{' '}<span className="pl amber">{`${events.length - red} amber`}</span></>;
}

const place = (range: Range, at: number) => Math.min(100, Math.max(0, (at - range.from) / (range.to - range.from) * 100));

function lifecycle(runs: ResourceRun[], range: Range): [number, string][] {
    return runs.flatMap(run => {
        const name = run.kind === 'op' ? 'Op' : runLabel(run.runKey);
        const marks: [number, string][] = [[Date.parse(run.start), `${name} started`]];
        if (run.end) marks.push([Date.parse(run.end), `${name} stopped`]);
        return marks;
    }).filter(([at]) => at >= range.from && at <= range.to);
}

function Lane({ range, events, runs, now, onZoom }: { range: Range; events: ResourceEvent[]; runs: ResourceRun[]; now: number; onZoom: (range: Range) => void }) {
    const [selected, setSelected] = useState<string>();
    const marks = lifecycle(runs, range);
    const hours = [0, 1, 2, 3, 4].map(part => clock.format(new Date(range.from + (range.to - range.from) * part / 4)));
    return <div className="pn lane"><div className="ah" style={{ padding: '0 0 4px' }}><b>Events</b><span className="mu sm">{`${events.length} ${events.length === 1 ? 'alert' : 'alerts'} and ${marks.length} lifecycle ${marks.length === 1 ? 'change' : 'changes'} · click an alert to zoom to it`}</span></div>
        <div className="row lc"><span><b>Lifecycle</b> · servers and mission</span><div className="trk">{marks.map(([at, label]) => { const left = place(range, at); return [<span className="lm" style={{ left: `${left}%` }} key={`m${at}${label}`} />, <span className={left > 50 ? 'll r' : 'll'} style={{ left: `${left}%` }} key={`l${at}${label}`}>{label}</span>]; })}</div></div>
        {events.map(event => { const left = place(range, Date.parse(event.start)); const right = place(range, event.end ? Date.parse(event.end) : now); return <div className="row" key={event.id}><span><b>{event.label}</b>{` · ${ruleName(event.rule)} · ${peakText(event.rule, event.peak)}`}</span><div className="trk"><button type="button" className={event.id === selected ? `ev ${event.level} on` : `ev ${event.level}`} aria-label={`${event.label}: ${ruleName(event.rule)}, ${duration(event, now)}`} aria-pressed={event.id === selected} title={event.detail} style={{ left: `${left}%`, width: `${Math.max(0.4, right - left)}%` }} onClick={() => { setSelected(event.id); onZoom(zoomTo(event, now)); }} /></div></div>; })}
        <div className="ax"><span /><div>{hours.map((hour, index) => <span key={index}>{hour}</span>)}</div></div></div>;
}

const armaColumns: Column<ArmaSample>[] = [
    { name: 'Instance', width: '26%', strong: true, text: row => row.label },
    { name: 'Server load', width: '16%', text: row => percent(row.mainThread) },
    { name: 'Busiest other thread', width: '18%', text: row => percent(row.busiestOther), sub: row => row.busiestOtherName ?? '' },
    { name: 'CPU', width: '14%', text: row => coreCount(row.cpu) },
    { name: 'Memory', width: '14%', text: row => mib(row.rssMiB) },
    { name: 'Players', width: '12%', text: row => row.players ?? '' }
];

function Moment({ at, onClose }: { at: number; onClose: () => void }) {
    const query = useApiQuery<ResourceSample | null>(`/resources/sample?at=${iso(at)}`);
    const sample = query.data;
    const red = sample?.alerts.filter(alert => alert.level === 'red').length ?? 0;
    return <div className="pn" style={{ padding: 0 }} aria-label="Selected moment" role="region"><div className="ph3"><b>{`At ${momentTime(sample ? Date.parse(sample.at) : at)}`}</b>{red ? <span className="pl red">{`${red} ${red === 1 ? 'alert' : 'alerts'} active`}</span> : null}<span className="f" /><button type="button" className="lk" onClick={onClose}><i className="mi">close</i>Close</button></div>
        <div className="pk" style={{ padding: '0 6px 6px' }}>{query.isPending ? <PageLoading /> : query.isError ? <PageFailed title="That moment did not load" detail={query.error.error} onRetry={() => void query.refetch()} /> : !sample ? <div className="mu" style={{ padding: '8px 10px' }}>No sample at that moment</div> : <>
            {sample.arma.length ? <ResourceTable columns={armaColumns} rows={orderedArma(sample.arma)} rowKey={row => row.series} level={row => sample.alerts.some(alert => alert.target === row.series && alert.level === 'red') ? 'red' : ''} /> : null}
            <ResourceTable columns={processColumns(sample)} rows={sample.processes} rowKey={row => String(row.pid)} limit={15} />
        </>}</div></div>;
}

export function HistoryView({ range, runs, layout, onZoom }: { range: Range; runs: ResourceRun[]; layout: Layout; onZoom: (range: Range) => void }) {
    const params = `from=${iso(range.from)}&to=${iso(range.to)}`;
    const history = useApiQuery<ResourceHistory>(`/resources/history?${params}`);
    const events = useApiQuery<ResourceEvent[]>(`/resources/events?${params}`);
    const [hover, setHover] = useState<number>();
    const [picked, setPicked] = useState<number>();
    if (history.isPending || events.isPending) return <PageLoading />;
    if (history.isError || events.isError) return <PageFailed title="Resource history did not load" detail={(history.error ?? events.error)?.error} onRetry={() => { void history.refetch(); void events.refetch(); }} />;
    const now = Date.now();
    const data = history.data;
    const charts = historyCharts(data, events.data, now);
    const marks = lifecycle(runs, range).map(([at]) => at);
    const phone = layout === 'phone';
    const summary = <div className={phone ? 'mu sm' : 'mu'}>{`${span(range)} · `}<AlertCounts events={events.data} />{phone || !data.times.length ? null : ' · Click a chart to see that moment'}</div>;
    if (!data.times.length) return <>{summary}<div className="est"><i className="mi">query_stats</i><b>No samples in this range</b><span>Widen the range or pick another operation</span></div></>;
    const pick = (index: number) => setPicked(data.times[index]);
    return <>
        {summary}
        {data.downsampled ? <div className="mu sm">Long range: each point is the average of several samples.</div> : null}
        {phone ? <div className="mu sm">Dashed gold lines mark server and mission changes. Red and amber bands mark alerts</div> : <Lane range={range} events={events.data} runs={runs} now={now} onZoom={onZoom} />}
        {phone ? charts.map(chart => <Plot chart={chart} times={data.times} width={343} height={120} marks={marks} onPick={pick} key={chart.title} />)
            : <div className="ch3 odd">{charts.map(chart => <Plot chart={chart} times={data.times} width={618} height={120} marks={marks} point={hover} onPoint={setHover} onPick={pick} key={chart.title} />)}</div>}
        {picked !== undefined ? <Moment at={picked} onClose={() => setPicked(undefined)} key={picked} /> : null}
    </>;
}
