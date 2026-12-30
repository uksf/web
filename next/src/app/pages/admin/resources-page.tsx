import { RetryButton } from '../../../ui/retry-button';
import { type FormEvent, useEffect, useId, useState } from 'react';
import { Select } from '../../../ui/select';
import { useApiQuery } from '../../query';
import { AdminPage, useLayout } from './admin-layout';
import { HistoryView, type Range } from './resource-history-view';
import { LiveView } from './resource-live-view';
import { OpsView } from './resource-ops-view';
import { runLabel, type ResourceRun } from './resource-model';
import { dayTime } from './format';
import '../../../ui/admin-resources.css';
import '../../../ui/admin-resources-small.css';

const chips = [['Live', 0], ['Last 1 h', 1], ['Last 4 h', 4], ['Last 12 h', 12], ['Last 1 d', 24]] as const;
type Chip = typeof chips[number][0];

const runName = (run: ResourceRun) => `${run.kind === 'op' ? 'Op' : runLabel(run.runKey)} · ${dayTime(run.start)}${run.end ? '' : ' (running)'}`;
const localInput = (at: number) => { const date = new Date(at - new Date(at).getTimezoneOffset() * 60000); return date.toISOString().slice(0, 16); };

function CustomRange({ range, onShow, onClose }: { range?: Range; onShow: (range: Range) => void; onClose: () => void }) {
    const id = useId();
    const [from, setFrom] = useState(range ? localInput(range.from) : '');
    const [to, setTo] = useState(range ? localInput(range.to) : '');
    useEffect(() => {
        const key = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
        window.addEventListener('keydown', key);
        return () => window.removeEventListener('keydown', key);
    }, [onClose]);
    const start = Date.parse(from);
    const end = Date.parse(to);
    const ordered = !Number.isNaN(start) && !Number.isNaN(end) && end > start;
    const tooLong = ordered && end - start > 31 * 24 * 3600 * 1000;
    const valid = ordered && !tooLong;
    const submit = (event: FormEvent) => { event.preventDefault(); if (valid) { onShow({ from: start, to: end }); onClose(); } };
    return <><div className="qov" onClick={onClose} /><form className="qdl rng" role="dialog" aria-modal="true" aria-labelledby={id} onSubmit={submit}><span className="qic"><i className="mi">date_range</i></span><h3 id={id}>Custom range</h3>
        <label className="lb2">From<input type="datetime-local" value={from} onChange={event => setFrom(event.target.value)} autoFocus /></label>
        <label className="lb2">To<input type="datetime-local" value={to} onChange={event => setTo(event.target.value)} /></label>
        {tooLong ? <p role="alert">A custom range can be at most 31 days</p> : null}
        <div className="qft"><button type="button" className="qb" onClick={onClose}>Cancel</button><button type="submit" className="qb r" disabled={!valid}>Show</button></div></form></>;
}

export function ResourcesPage() {
    const layout = useLayout();
    const phone = layout === 'phone';
    const runs = useApiQuery<ResourceRun[]>('/resources/runs');
    const [chip, setChip] = useState<Chip | undefined>('Live');
    const [run, setRun] = useState('');
    const [range, setRange] = useState<Range>();
    const [custom, setCustom] = useState(false);
    const [ops, setOps] = useState(false);
    const show = (next: Range | undefined, nextChip?: Chip, nextRun = '') => { setRange(next); setChip(nextChip); setRun(nextRun); setOps(false); };
    const pickChip = (name: Chip) => { const hours = chips.find(([label]) => label === name)?.[1] ?? 0; const now = Date.now(); show(hours ? { from: now - hours * 3600000, to: now } : undefined, name); };
    const pickRun = (id: string) => { const found = runs.data?.find(item => item.id === id); if (found) show({ from: Date.parse(found.start), to: found.end ? Date.parse(found.end) : Date.now() }, undefined, found.id); };
    const options = (runs.data ?? []).map(item => ({ value: item.id, label: runName(item) }));
    const selected = options.find(option => option.value === run);
    const chipBar = <div className={phone ? 'prb' : 'chs'} role="group" aria-label="Time range">{chips.map(([name]) => <button type="button" className={name === chip && !ops ? 'on' : ''} aria-pressed={name === chip && !ops} onClick={() => pickChip(name)} key={name}>{name}</button>)}</div>;
    const picker = runs.isError
        ? <p role="alert">Recorded runs did not load{runs.error?.error ? <>. <span data-feedback-secret>{runs.error.error}</span></> : null} <RetryButton onRetry={() => runs.refetch()}>Try again</RetryButton></p>
        : <Select className={selected ? 'sel' : 'sel ph'} value={run} options={options} onChange={pickRun} label="Recorded run"><span className="f">{selected?.label ?? 'Recorded run'}</span><i className="mi">arrow_drop_down</i></Select>;
    const customLabel = range && !chip && !run ? `${dayTime(range.from)} – ${dayTime(range.to)}` : 'Custom range';
    const bar = phone
        ? <>{chipBar}<div className="prr">{picker}<button type="button" className="ib icb lg" aria-label="Custom range" onClick={() => setCustom(true)}><i className="mi">date_range</i></button></div></>
        : <div className="rb">{chipBar}{picker}<button type="button" className="sel" style={{ minWidth: 0 }} onClick={() => setCustom(true)}><i className="mi">date_range</i><span>{customLabel}</span></button><span className="f" /><button type="button" className={ops ? 'osb on' : 'osb'} aria-pressed={ops} onClick={() => setOps(!ops)}><i className="mi">leaderboard</i>Op summary</button></div>;
    const content = <>{bar}{ops && !phone ? <OpsView runs={runs.data ?? []} onOpen={pickRun} /> : range ? <HistoryView range={range} runs={runs.data ?? []} layout={layout} onZoom={next => show(next)} key={`${range.from}-${range.to}`} /> : <LiveView layout={layout} />}</>;
    return <AdminPage tab="Resources" body={phone ? 'pr' : 'p1body'} overlay={custom ? <CustomRange range={range} onShow={next => show(next)} onClose={() => setCustom(false)} /> : null}>
        {phone ? content : <div className="rs">{content}</div>}
    </AdminPage>;
}
