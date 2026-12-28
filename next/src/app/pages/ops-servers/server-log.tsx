import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useCore } from '../../core-context';
import { Segments } from './editor-fields';
import { FilterMenu, StepButton, Toggle } from './log-controls';
import { levels, lineTags, lineTime, LineText, passes, type LogFilters, type LogTags } from './log-lines';
import { useLogStream, type LogStream } from './log-stream';
import { serverState, type GameServer } from './servers-model';
import { serverLink, StatePill } from './servers-list';
import { errorText, saveBlob, useTransfer } from './transfer';

const overscan = 30;
type Row = { n: number; text: string; tags: LogTags };

function useVisible(count: number, rowHeight: number, openedAt: number, extra: number) {
    const ref = useRef<HTMLDivElement>(null);
    const [scroll, setScroll] = useState({ top: 0, height: 600 });
    const indexAt = (y: number) => openedAt < 0 || y < (openedAt + 1) * rowHeight ? y / rowHeight : Math.max(openedAt, (y - extra) / rowHeight);
    const from = indexAt(scroll.top), to = indexAt(scroll.top + scroll.height);
    const start = Math.max(0, Math.floor(from) - overscan);
    const end = Math.min(count, Math.ceil(to) + overscan);
    const onScroll = () => { if (ref.current) setScroll({ top: ref.current.scrollTop, height: ref.current.clientHeight }); };
    return { ref, start, end, onScroll, from, to };
}

function LogState({ stream, shown, total }: { stream: LogStream; shown: number; total: number }) {
    if (stream.failed && !total) {
        return <div className="ldg" role="alert"><i className="mi">error</i>The log did not load<button type="button" className="b2" onClick={stream.retry}>Try again</button></div>;
    }
    if (!stream.complete && !shown) return <div className="ldg"><i className="mi spin">autorenew</i>Loading the log</div>;
    if (stream.complete && !total) return <div className="ldg">This log is empty</div>;
    return null;
}

function TapMenu({ row, onCopy }: { row: Row; onCopy: (n: number) => void }) {
    const time = lineTime(row.text);
    return <div className="tapm">{`Line ${row.n}${time ? ` · ${time}` : ''} · `}<button type="button" onClick={event => { event.stopPropagation(); onCopy(row.n); }}>Copy link</button></div>;
}

function Markers({ shown }: { shown: Row[] }) {
    const flagged = shown.flatMap((row, index) => row.tags.level === 'error' || row.tags.level === 'warning' ? [{ index, error: row.tags.level === 'error' }] : []).slice(0, 300);
    return <>{flagged.map(marker => <i key={marker.index} style={{ top: `${marker.index / shown.length * 100}%`, background: marker.error ? 'var(--log-error)' : 'var(--log-warn)' }} />)}</>;
}

export function ServerLog({ server, line, phone, stop }: { server: GameServer; line?: number; phone: boolean; stop: ReactNode }) {
    const { messages } = useCore();
    const transfer = useTransfer();
    const [params] = useSearchParams();
    const sources = (server.logSources?.length ? server.logSources : [{ name: 'Server', isServer: true }]).map(source => source.name);
    const linked = params.get('source');
    const [source, setSource] = useState(linked && sources.includes(linked) ? linked : sources[0]);
    const stream = useLogStream(server.id, source);
    const [query, setQuery] = useState('');
    const [current, setCurrent] = useState(0);
    const [times, setTimes] = useState(!phone);
    const [follow, setFollow] = useState(!line);
    const [filters, setFilters] = useState<LogFilters>({ levels: [], mods: [], components: [] });
    const [tapped, setTapped] = useState<number | undefined>(line);
    const rowHeight = 32;
    const tagged = useMemo(() => stream.lines.map((text, index) => ({ n: index + 1, text, tags: lineTags(text) })), [stream.lines]);
    const shown = useMemo(() => tagged.filter(row => passes(row.tags, filters)), [tagged, filters]);
    const options = useMemo(() => ({
        mods: [...new Set(tagged.flatMap(row => row.tags.mods))].sort(),
        components: [...new Set(tagged.flatMap(row => row.tags.components))].sort()
    }), [tagged]);
    const needle = query.trim().toLowerCase();
    const hits = useMemo(() => needle ? shown.flatMap((row, index) => row.text.toLowerCase().includes(needle) ? [index] : []) : [], [shown, needle]);
    const hit = hits.length ? Math.min(current, hits.length - 1) : 0;
    const [measured, setMeasured] = useState<{ n?: number; extra: number }>({ extra: 0 });
    const openedAt = tapped === undefined ? -1 : shown.findIndex(row => row.n === tapped);
    const extra = openedAt >= 0 && measured.n === tapped ? measured.extra : 0;
    const { ref, start, end, onScroll, from, to } = useVisible(shown.length, rowHeight, openedAt, extra);
    useLayoutEffect(() => {
        const root = ref.current;
        const row = root?.querySelector<HTMLElement>('.lrow.op');
        const menu = root?.querySelector<HTMLElement>('.tapm');
        if (!row) return;
        const grown = Math.max(0, row.getBoundingClientRect().height - rowHeight) + (menu?.getBoundingClientRect().height ?? 0);
        setMeasured(current => current.n === tapped && current.extra === grown ? current : { n: tapped, extra: grown });
    }, [openedAt, shown, times, query, tapped, start, end]);
    const scrollTo = (index: number) => {
        if (!ref.current) return;
        const bump = openedAt >= 0 && openedAt < index ? extra : 0;
        ref.current.scrollTop = Math.max(0, index * rowHeight + bump - ref.current.clientHeight / 2);
    };
    useLayoutEffect(() => { if (follow && ref.current) ref.current.scrollTop = ref.current.scrollHeight; }, [follow, shown.length]);
    useEffect(() => { if (line && stream.complete) { const index = shown.findIndex(row => row.n === line); if (index >= 0) scrollTo(index); } }, [stream.complete]);
    const step = (by: number) => {
        if (!hits.length) return;
        const next = (hit + by + hits.length) % hits.length;
        setCurrent(next);
        setFollow(false);
        scrollTo(hits[next]);
    };
    const download = () => transfer.blob(`/gameservers/${encodeURIComponent(server.id)}/log/download?source=${encodeURIComponent(source)}`)
        .then(blob => saveBlob(blob, `${server.name}_${source}.rpt`))
        .catch(error => messages.failed(errorText(error, 'No log file found')));
    const copyLink = (n: number) => {
        const link = `${window.location.origin}/operations/servers?log=${encodeURIComponent(server.id)}&source=${encodeURIComponent(source)}&line=${n}`;
        void navigator.clipboard?.writeText(link);
    };
    const currentLine = hits.length ? shown[hits[hit]]?.n : undefined;
    const tap = (n: number) => setTapped(n === tapped ? undefined : n);
    const rows = shown.slice(start, end).map(row => {
        const mark = row.n === currentLine ? 'cur' : needle && row.text.toLowerCase().includes(needle) ? 'hit' : '';
        const number = <i><button type="button" aria-label={`Line ${row.n} actions`} aria-expanded={row.n === tapped} onClick={event => { event.stopPropagation(); tap(row.n); }}>{row.n}</button></i>;
        const body = <div className={['lrow s32', row.n === tapped ? 'op' : '', mark].filter(Boolean).join(' ')} key={row.n} onClick={() => tap(row.n)}>{number}<LineText line={row.text} query={needle} times={times} /></div>;
        return row.n === tapped ? [<TapMenu key="tapm" row={row} onCopy={copyLink} />, body] : body;
    });
    const view = shown.length ? { top: `${Math.min(100, from / shown.length * 100)}%`, height: `${Math.min(100, (to - from) / shown.length * 100)}%` } : { top: 0, height: '100%' };
    const scrolled = () => {
        onScroll();
        if (ref.current && ref.current.scrollTop + ref.current.clientHeight < ref.current.scrollHeight - rowHeight * 2) setFollow(false);
    };
    const lines = <div className="lgb"><div className="lgl" ref={ref} onScroll={scrolled} data-testid="log-lines">
        <LogState stream={stream} shown={shown.length} total={tagged.length} />
        <div style={{ height: start * rowHeight + (openedAt < start ? extra : 0) }} />{rows}<div style={{ height: (shown.length - end) * rowHeight + (openedAt >= end ? extra : 0) }} />
    </div><div className="mm" data-testid="log-minimap" aria-hidden="true"><Markers shown={shown} /><span className="v" style={view} /></div></div>;
    const pickSource = (value: string) => { setSource(value); setTapped(undefined); };
    const sourceSwitch = sources.length > 1 ? <Segments label="Log source" options={sources} value={source} onChange={pickSource} /> : null;
    const counter = hits.length ? `${hit + 1} of ${hits.length}` : needle ? 'No matches' : '';
    const search = <div className="q"><i className="mi">search</i>
        <input data-feedback-secret aria-label="Search the log" placeholder="Search"
            value={query} onChange={event => { setQuery(event.target.value); setCurrent(0); }} onKeyDown={event => { if (event.key === 'Enter') step(event.shiftKey ? -1 : 1); }} />
        {phone ? <small>{counter}</small> : null}</div>;
    const steps = <><StepButton up disabled={!hits.length} onStep={step} /><StepButton up={false} disabled={!hits.length} onStep={step} /></>;
    const filterMenus = <>
        <FilterMenu icon="tune" label="Level" options={levels} selected={filters.levels} onChange={selected => setFilters({ ...filters, levels: selected })} />
        <FilterMenu icon="category" label="Components" options={options.components} selected={filters.components} onChange={selected => setFilters({ ...filters, components: selected })} />
        <FilterMenu icon="extension" label="Mods" options={options.mods} selected={filters.mods} onChange={selected => setFilters({ ...filters, mods: selected })} />
    </>;
    const toggles = <>
        <Toggle icon="schedule" label="Times" on={times} onToggle={() => setTimes(!times)} />
        <Toggle icon="vertical_align_bottom" label="Follow" on={follow} onToggle={() => setFollow(!follow)} />
    </>;
    const downloadButton = <button type="button" className="ib3 icb lg" aria-label="Download the log" onClick={() => void download()}><i className="mi">download</i></button>;
    const back = <Link className={phone ? 'bk4' : 'bk'} to={serverLink(server.id)}><i className="mi">arrow_back</i>{phone ? server.name : 'Servers'}</Link>;
    if (phone) {
        return <div className="qo"><div className="pd4">{back}<div className="hd"><b>{server.name}</b><StatePill state={serverState(server)} /><span className="f" />{stop}</div><div className="plg">
            <div className="r">{sourceSwitch}<span className="f" />{toggles}{downloadButton}</div>
            <div className="r">{search}{steps}</div><div className="r">{filterMenus}</div>{lines}</div></div></div>;
    }
    return <div className="pn lgp" data-testid="server-log"><div className="crumb">{back}<span>/</span><b>{server.name}</b><StatePill state={serverState(server)} /><span className="f" />{stop}</div>
        <div className="lg"><div className="lgt">{sourceSwitch}{search}<span className="cnt">{counter}</span>{steps}<span className="f" />{filterMenus}{toggles}{downloadButton}</div>{lines}</div></div>;
}
