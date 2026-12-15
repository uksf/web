import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useCore } from '../../core-context';
import { Segments } from './editor-fields';
import { FilterMenu, StepButton, Toggle } from './log-controls';
import { levels, lineTags, lineTime, LineText, passes, type LogFilters } from './log-lines';
import { useLogStream } from './log-stream';
import { serverState, type GameServer } from './servers-model';
import { serverLink, StatePill } from './servers-list';
import { errorText, saveBlob, useTransfer } from './transfer';

const overscan = 30;

function useVisible(count: number, rowHeight: number) {
    const ref = useRef<HTMLDivElement>(null);
    const [scroll, setScroll] = useState({ top: 0, height: 600 });
    const start = Math.max(0, Math.floor(scroll.top / rowHeight) - overscan);
    const end = Math.min(count, Math.ceil((scroll.top + scroll.height) / rowHeight) + overscan);
    const onScroll = () => { if (ref.current) setScroll({ top: ref.current.scrollTop, height: ref.current.clientHeight }); };
    return { ref, start, end, onScroll, scroll };
}

export function ServerLog({ server, line, phone, stop }: { server: GameServer; line?: number; phone: boolean; stop: ReactNode }) {
    const { messages } = useCore();
    const transfer = useTransfer();
    const sources = (server.logSources?.length ? server.logSources : [{ name: 'Server', isServer: true }]).map(source => source.name);
    const [source, setSource] = useState(sources[0]);
    const stream = useLogStream(server.id, source);
    const [query, setQuery] = useState('');
    const [current, setCurrent] = useState(0);
    const [times, setTimes] = useState(!phone);
    const [follow, setFollow] = useState(!line);
    const [filters, setFilters] = useState<LogFilters>({ levels: [], mods: [], components: [] });
    const [tapped, setTapped] = useState<number | undefined>(line);
    const rowHeight = phone ? 18 : 20;
    const tagged = useMemo(() => stream.lines.map((text, index) => ({ n: index + 1, text, tags: lineTags(text) })), [stream.lines]);
    const shown = useMemo(() => tagged.filter(row => passes(row.tags, filters)), [tagged, filters]);
    const options = useMemo(() => ({ mods: [...new Set(tagged.flatMap(row => row.tags.mods))].sort(), components: [...new Set(tagged.flatMap(row => row.tags.components))].sort() }), [tagged]);
    const needle = query.trim().toLowerCase();
    const hits = useMemo(() => needle ? shown.flatMap((row, index) => row.text.toLowerCase().includes(needle) ? [index] : []) : [], [shown, needle]);
    const { ref, start, end, onScroll, scroll } = useVisible(shown.length, rowHeight);
    const scrollTo = (index: number) => { if (ref.current) ref.current.scrollTop = Math.max(0, index * rowHeight - ref.current.clientHeight / 2); };
    useLayoutEffect(() => { if (follow && ref.current) ref.current.scrollTop = ref.current.scrollHeight; }, [follow, shown.length]);
    useEffect(() => { if (line && stream.complete) { const index = shown.findIndex(row => row.n === line); if (index >= 0) scrollTo(index); } }, [stream.complete]);
    const step = (by: number) => {
        if (!hits.length) return;
        const next = (current + by + hits.length) % hits.length;
        setCurrent(next);
        setFollow(false);
        scrollTo(hits[next]);
    };
    const download = () => transfer.blob(`/gameservers/${encodeURIComponent(server.id)}/log/download?source=${encodeURIComponent(source)}`).then(blob => saveBlob(blob, `${server.name}_${source}.rpt`)).catch(error => messages.show(errorText(error, 'No log file found')));
    const copyLink = (n: number) => void navigator.clipboard?.writeText(`${window.location.origin}/operations/servers?log=${encodeURIComponent(server.id)}&line=${n}`);
    const currentLine = hits.length ? shown[hits[current % hits.length]]?.n : undefined;
    const rows = shown.slice(start, end).map(row => {
        const body = <div className={row.n === currentLine ? 'cur' : needle && row.text.toLowerCase().includes(needle) ? 'hit' : ''} key={row.n} onClick={() => setTapped(row.n === tapped ? undefined : row.n)}><i>{row.n}</i><LineText line={row.text} query={needle} times={times} /></div>;
        if (row.n !== tapped) return body;
        return [<div className="tapm" key="tapm">{`Line ${row.n}${lineTime(row.text) ? ` · ${lineTime(row.text)}` : ''} · `}<u role="button" tabIndex={0} onClick={event => { event.stopPropagation(); copyLink(row.n); }} onKeyDown={event => { if (event.key === 'Enter') copyLink(row.n); }}>Copy link</u></div>, body];
    });
    const markers = shown.length ? shown.flatMap((row, index) => row.tags.level === 'error' || row.tags.level === 'warning' ? [{ top: index / shown.length * 100, colour: row.tags.level === 'error' ? 'var(--log-error)' : 'var(--log-warn)' }] : []).slice(0, 300) : [];
    const total = shown.length * rowHeight;
    const view = total ? { top: `${Math.min(100, scroll.top / total * 100)}%`, height: `${Math.min(100, scroll.height / total * 100)}%` } : { top: 0, height: '100%' };
    const lines = <div className="lgb"><div className="lgl" ref={ref} onScroll={() => { onScroll(); if (ref.current && ref.current.scrollTop + ref.current.clientHeight < ref.current.scrollHeight - rowHeight * 2) setFollow(false); }} data-testid="log-lines">
        {stream.complete || shown.length ? null : <div className="ldg"><i className="mi spin">autorenew</i>Loading the log</div>}
        {stream.complete && !tagged.length ? <div className="ldg">This log is empty</div> : null}
        <div style={{ height: start * rowHeight }} />{rows}<div style={{ height: (shown.length - end) * rowHeight }} />
    </div><div className="mm" data-testid="log-minimap" aria-hidden="true">{markers.map((marker, index) => <i key={index} style={{ top: `${marker.top}%`, background: marker.colour }} />)}<span className="v" style={view} /></div></div>;
    const sourceSwitch = sources.length > 1 ? <Segments label="Log source" options={sources} value={source} onChange={value => { setSource(value); setTapped(undefined); }} /> : null;
    const search = <div className="q"><i className="mi">search</i><input aria-label="Search the log" placeholder="Search" value={query} onChange={event => { setQuery(event.target.value); setCurrent(0); }} onKeyDown={event => { if (event.key === 'Enter') step(event.shiftKey ? -1 : 1); }} />{phone ? <small>{hits.length ? `${current + 1} of ${hits.length}` : needle ? 'No matches' : ''}</small> : null}</div>;
    const steps = <><StepButton up disabled={!hits.length} onStep={step} /><StepButton up={false} disabled={!hits.length} onStep={step} /></>;
    const filterMenus = <><FilterMenu icon="tune" label="Level" options={levels} selected={filters.levels} onChange={selected => setFilters({ ...filters, levels: selected })} /><FilterMenu icon="category" label="Components" options={options.components} selected={filters.components} onChange={selected => setFilters({ ...filters, components: selected })} /><FilterMenu icon="extension" label="Mods" options={options.mods} selected={filters.mods} onChange={selected => setFilters({ ...filters, mods: selected })} /></>;
    const downloadButton = <button type="button" className="ib3" aria-label="Download the log" onClick={() => void download()}><i className="mi">download</i></button>;
    const back = <Link className={phone ? 'bk4' : 'bk'} to={serverLink(server.id)}><i className="mi">arrow_back</i>{phone ? server.name : 'Servers'}</Link>;
    if (phone) return <div className="qo"><div className="pd4">{back}<div className="hd"><b>{server.name}</b><StatePill state={serverState(server)} /><span className="f" />{stop}</div><div className="plg">
        <div className="r">{sourceSwitch}<span className="f" /><Toggle icon="schedule" label="Times" on={times} onToggle={() => setTimes(!times)} /><Toggle icon="vertical_align_bottom" label="Follow" on={follow} onToggle={() => setFollow(!follow)} />{downloadButton}</div>
        <div className="r">{search}{steps}</div><div className="r">{filterMenus}</div>{lines}</div></div></div>;
    return <div className="pn lgp" data-testid="server-log"><div className="crumb">{back}<span>/</span><b>{server.name}</b><StatePill state={serverState(server)} /><span className="f" />{stop}</div>
        <div className="lg"><div className="lgt">{sourceSwitch}{search}<span className="cnt">{hits.length ? `${current + 1} of ${hits.length}` : needle ? 'No matches' : ''}</span>{steps}<span className="f" />{filterMenus}<Toggle icon="schedule" label="Times" on={times} onToggle={() => setTimes(!times)} /><Toggle icon="vertical_align_bottom" label="Follow" on={follow} onToggle={() => setFollow(!follow)} />{downloadButton}</div>{lines}</div></div>;
}
