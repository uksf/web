import { useState, type CSSProperties, type ReactNode } from 'react';
import { Segments } from './ops-servers-edit';
import { StatePill, toggleKeys } from './ops-servers-list';
import { logLines, logMarkers, logSearch, logSources, type LogLine } from './ops-servers-log-fixture';

export type LogSearch = { query: string; hits: number[]; current: number };
const markerColour = { wn: 'var(--log-warn)', er: 'var(--log-error)', hit: 'var(--gold)' };
const lgFill = { flex: '1 1 0%' } as CSSProperties;

function marked(text: string, query: string): ReactNode {
    const at = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
    if (at < 0) return text;
    return <>{text.slice(0, at)}<mark>{text.slice(at, at + query.length)}</mark>{text.slice(at + query.length)}</>;
}

function LineBody({ line, query, times }: { line: LogLine; query: string; times: boolean }) {
    const ts = times ? <span className="r-ts">{line.ts}</span> : null;
    if (line.kind === 'ms' || line.kind === 'wn' || line.kind === 'er') return <span>{ts} <span className={`r-${line.kind}`}>{marked(line.text, query)}</span></span>;
    if (line.kind === 'text') return <span>{ts}{marked(` ${line.text}`, query)}</span>;
    return <span>{ts} <span className="r-tg">[UKSF]</span> <span className="r-cp">{`(${line.kind})`}</span> <span className="r-in">INFO:</span>{marked(` ${line.text}`, query)}</span>;
}

const copyLink = (n: number) => navigator.clipboard?.writeText(`${location.href}#L${n}`);

export const Minimap = () => <div className="mm" aria-hidden="true">{logMarkers.map(marker => <i key={marker.top} style={{ top: `${marker.top}%`, background: markerColour[marker.kind] }} />)}<span className="v" /></div>;

export function LogLines({ search, tapped, onTap, times = true }: { search: LogSearch; tapped?: number; onTap?: (n: number) => void; times?: boolean }) {
    const current = search.hits[search.current];
    return <div className="lgl">{logLines.map(line => {
        const hit = search.hits.includes(line.n);
        const row = <div className={line.n === current ? 'cur' : hit ? 'hit' : ''} key={line.n} onClick={onTap ? () => onTap(line.n) : undefined}><i>{line.n}</i><LineBody line={line} query={hit ? search.query : ''} times={times} /></div>;
        if (line.n !== tapped) return row;
        return [<div className="tapm" key="tapm">{`Line ${line.n} · ${line.ts} · `}<u role="button" tabIndex={0} onClick={() => copyLink(line.n)} onKeyDown={toggleKeys(() => copyLink(line.n))}>Copy link</u></div>, row];
    })}</div>;
}

export function useLogSearch() {
    const [search, setSearch] = useState<LogSearch>(logSearch);
    const setQuery = (query: string) => setSearch({ query, hits: query.trim() ? logLines.filter(line => line.text.toLowerCase().includes(query.trim().toLowerCase())).map(line => line.n) : [], current: 0 });
    const step = (by: number) => setSearch({ ...search, current: search.hits.length ? (search.current + by + search.hits.length) % search.hits.length : 0 });
    return { search, setQuery, step };
}

export function Toggle({ icon, label, on, onToggle }: { icon: string; label: string; on: boolean; onToggle: () => void }) {
    return <button type="button" className={on ? 'fb on' : 'fb'} aria-pressed={on} onClick={onToggle}><i className="mi">{icon}</i>{label}</button>;
}

export function useLogToggles() {
    const [on, setOn] = useState<Record<string, boolean>>({ level: true, follow: true, times: false, components: false, mods: false });
    return { on, toggle: (key: string, icon: string, label: string) => <Toggle icon={icon} label={label} on={on[key]} onToggle={() => setOn({ ...on, [key]: !on[key] })} /> };
}

export const logDownload = `data:text/plain;charset=utf-8,${encodeURIComponent(logLines.map(line => `${line.ts} ${line.text}`).join('\n'))}`;
export const StepButton = ({ up, onStep }: { up: boolean; onStep: (by: number) => void }) => <button type="button" className="ib3" aria-label={up ? 'Previous match' : 'Next match'} onClick={() => onStep(up ? -1 : 1)}><i className="mi">{up ? 'keyboard_arrow_up' : 'keyboard_arrow_down'}</i></button>;

export function ServerLog({ onStop }: { onStop: () => void }) {
    const [source, setSource] = useState(logSources[0]);
    const { search, setQuery, step } = useLogSearch();
    const { toggle } = useLogToggles();
    return <div className="pn lgp"><div className="crumb"><a className="bk" href="/ops/servers/Ops-17-Servers"><i className="mi">arrow_back</i>Servers</a><span>/</span><b>Main</b><StatePill state="Running" /><span className="f" /><button type="button" className="b2" onClick={onStop}>Stop</button></div>
        <div className="lg" style={lgFill}><div className="lgt"><Segments label="Log source" options={logSources} value={source} onChange={setSource} /><div className="q"><i className="mi">search</i><input aria-label="Search the log" value={search.query} onChange={event => setQuery(event.target.value)} /></div><span className="cnt">{search.hits.length ? `${search.current + 1} of ${search.hits.length}` : 'No matches'}</span><StepButton up onStep={step} /><StepButton up={false} onStep={step} /><span className="f" />{toggle('level', 'tune', 'Level · 2')}{toggle('components', 'category', 'Components')}{toggle('mods', 'extension', 'Mods')}{toggle('follow', 'vertical_align_bottom', 'Follow')}<a className="ib3" href={logDownload} download="Main.log" aria-label="Download the log"><i className="mi">download</i></a></div>
            <div className="lgb"><LogLines search={search} /><Minimap /></div></div></div>;
}
