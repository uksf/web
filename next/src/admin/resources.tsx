import { type CSSProperties, useState } from 'react';
import charts from './resource-charts.json';
import { Chart, type ChartSpec } from './resource-chart';
import { LiveBody } from './resource-live';
import { PhoneLive, PhoneOp } from './resource-phone';
import { op, opComparison, opSummaries, type Range } from './resource-fixture';
import { alertCounts, RangeChips, RunPicker } from './resource-bar';
import type { Layout } from './frame';
import '../ui/admin-resources.css';
import '../ui/admin-resources-small.css';

export type ResourceState = 'hover' | 'op' | 'ops' | 'waiting' | 'no-samples' | 'unsupported';

const opCharts = charts.op as ChartSpec[];
const unpicked = '';
const bare = { minWidth: 0 } as CSSProperties;

const lanePad = { padding: '0 0 4px' } as CSSProperties;
const momentPad = { padding: 0 } as CSSProperties;
const tablePad = { padding: '0 6px 6px' } as CSSProperties;

function Lane() {
    const [selected, setSelected] = useState(op.selectedEvent);
    return <div className="pn lane"><div className="ah" style={lanePad}><b>Events</b><span className="mu sm">{`${op.events.length} alerts and ${op.lifecycle.length} lifecycle changes · click an alert to zoom to it`}</span></div>
        <div className="row lc"><span><b>Lifecycle</b> · servers and mission</span><div className="trk">{op.lifecycle.map(([at, label]) => [<span className="lm" style={{ left: `${at}%` }} key={`m${at}`} />, <span className={at > 50 ? 'll r' : 'll '} style={{ left: `${at}%` }} key={`l${at}`}>{label}</span>])}</div></div>
        {op.events.map(([who, what, tone, at, width], index) => <div className="row" key={index}><span><b>{who}</b>{` · ${what}`}</span><div className="trk"><button type="button" className={index === selected ? `ev ${tone} on` : `ev ${tone}`} aria-label={`${who}: ${what}`} aria-pressed={index === selected} style={{ left: `${at}%`, width: `${width}%` }} onClick={() => setSelected(index)} /></div></div>)}
        <div className="ax"><span /><div>{op.hours.map(hour => <span key={hour}>{hour}</span>)}</div></div></div>;
}

function Moment() {
    const [open, setOpen] = useState(true);
    if (!open) return null;
    return <div className="pn" style={momentPad}><div className="ph3"><b>{`At ${op.moment}`}</b><span className="pl red">{`${op.red} alerts active`}</span><span className="f" /><button type="button" className="lk" onClick={() => setOpen(false)}><i className="mi">close</i>Close</button></div><div className="pk" style={tablePad}>
        <div><table className="tb "><thead><tr>{[['Instance', '28%'], ['Server load', '18%'], ['FPS', '12%'], ['AI', '12%'], ['CPU', '18%'], ['Players', '12%']].map(([name, width]) => <th className="" style={{ width }} key={name}>{name}</th>)}</tr></thead><tbody>{op.instances.map(([name, load, fps, ai, cpu, players, red]) => <tr className={red ? 'red' : ''} key={name}><td className="b">{name}</td><td className="">{load}</td><td className="">{fps}</td><td className="">{ai}</td><td className="">{cpu}</td><td className="">{players}</td></tr>)}</tbody></table></div>
        <div><table className="tb "><thead><tr>{[['Process', '24%'], ['Group', '16%'], ['CPU', '13%'], ['Memory', '13%'], ['State', '20%'], ['PID', '12%']].map(([name, width]) => name === 'CPU' ? <th className="s" style={{ width }} key={name}>CPU<i className="mi">arrow_downward</i></th> : <th className="" style={{ width }} key={name}>{name}</th>)}</tr></thead><tbody>{op.processes.map(([name, group, cores, coresNote, memory, memoryNote, state, pid]) => <tr className="" key={pid}><td className="b">{name}</td><td className="">{group}</td><td className="">{cores}<small>{coresNote}</small></td><td className="">{memory}<small>{memoryNote}</small></td><td className="">{state}</td><td className="">{pid}</td></tr>)}</tbody></table></div>
    </div></div>;
}

function OpBody() {
    return <>
        <div className="mu">{`${op.span} · `}{alertCounts(op.red, op.amber)}{' · Click a chart to see that moment'}</div>
        <Lane />
        <div className="ch3 odd">{opCharts.map(chart => <Chart chart={chart} key={chart.title} />)}</div>
        <Moment />
    </>;
}

const clear = { padding: 0 } as CSSProperties;
const flat = { background: 'transparent' } as CSSProperties;
const opHeads: [string, string][] = [['Length', '11%'], ['Peak players', '11%'], ['Average load', '11%'], ['Above 90%', '10%'], ['Lowest FPS', '10%'], ['Alerts', '20%'], ['', '10%']];

function OpsBody() {
    return <div className="pn ops"><div className="ah" style={clear}><b>Op summary</b><span className="mu sm">Each op beside the previous ones, from the recorded runs</span></div>
        <div className="cmp4">{opComparison.map(([label, value, note, up]) => <div key={label}>{label}<b>{value}</b><span className={up ? 'up' : undefined}>{note}</span></div>)}</div>
        <div className="pn tp" style={flat}><table className="tb "><thead><tr><th className="s" style={{ width: '17%' }}>Op<i className="mi">arrow_downward</i></th>{opHeads.map(([name, width]) => <th className="" style={{ width }} key={name}>{name}</th>)}</tr></thead><tbody>
            {opSummaries.map(([date, name, length, players, load, above, fps, red, amber], index) => <tr className={index === 0 ? 'on' : ''} key={date}><td className="b">{date}<small>{name}</small></td><td className="">{length}</td><td className="">{players}</td><td className="">{load}</td><td className="">{above}</td><td className="">{fps}</td><td className="">{alertCounts(red, amber)}</td><td className=""><a className="lk" href="/admin/resources/op"><i className="mi">arrow_forward</i>Open</a></td></tr>)}
        </tbody></table></div></div>;
}

const notePad = { padding: '24px 0' } as CSSProperties;

function Body({ state, layout }: { state?: ResourceState; layout: Layout }) {
    if (state === 'op') return <OpBody />;
    if (state === 'ops') return <OpsBody />;
    if (state === 'waiting') return <div className="mu" style={notePad}>Waiting for the first sample…</div>;
    if (state === 'unsupported') return <div className="mu" style={notePad}>Resource monitoring runs only on the Linux host</div>;
    if (state === 'no-samples') return <div className="est"><i className="mi">query_stats</i><b>No samples in this range</b><span>Widen the range or pick another operation</span></div>;
    return <LiveBody layout={layout} hover={state === 'hover'} />;
}

const initialRange = (state?: ResourceState): Range | undefined => state === 'op' || state === 'ops' ? undefined : state === 'no-samples' ? 'Last 1 h' : 'Live';

export function ResourcesPage({ layout, state }: { layout: Layout; state?: ResourceState }) {
    const [range, setRange] = useState(initialRange(state));
    const [run, setRun] = useState<string>(state === 'op' ? op.run : unpicked);
    if (layout === 'phone') return state === 'op' ? <PhoneOp range={range} onRange={setRange} run={run} onRun={setRun} /> : <PhoneLive range={range} onRange={setRange} run={run} onRun={setRun} />;
    return <div className="rs"><div className="rb"><RangeChips className="chs" range={range} onRange={setRange} /><RunPicker run={run} onRun={setRun} /><button type="button" className="sel" style={bare}><i className="mi">date_range</i><span>{state === 'op' ? op.window : 'Custom range'}</span></button><span className="f" /><a className={state === 'ops' ? 'osb on' : 'osb'} href="/admin/resources/ops"><i className="mi">leaderboard</i>Op summary</a></div><Body state={state} layout={layout} /></div>;
}
