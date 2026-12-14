import { type CSSProperties, useState } from 'react';
import charts from './resource-charts.json';
import { Chart, Heat, type ChartSpec } from './resource-chart';
import { heat } from './resource-live';
import { alertCounts, RangeChips, RunPicker } from './resource-bar';
import { alerts, instances, op, processCount, services, tiles, topProcesses, updatedAt, type Range } from './resource-fixture';

type PhoneProps = { range?: Range; onRange: (range: Range) => void; run: string; onRun: (run: string) => void };

const phoneLive = charts.phoneLive as ChartSpec[];
const phoneOp = charts.phoneOp as ChartSpec[];

function Bar({ range, onRange, run, onRun }: PhoneProps) {
    return <><RangeChips className="prb" range={range} onRange={onRange} /><div className="prr"><RunPicker run={run} onRun={onRun} /><button type="button" className="ib" aria-label="Custom range"><i className="mi">date_range</i></button><a className="ib" href="/admin/resources/ops" aria-label="Op summary"><i className="mi">leaderboard</i></a></div></>;
}

const grow = { flex: 1 } as CSSProperties;
const serversPad = { padding: '4px 0' } as CSSProperties;
const serversHead = { padding: '8px 14px 4px' } as CSSProperties;
const heatPad = { padding: '14px 16px' } as CSSProperties;
const heatHead = { padding: '0 0 10px' } as CSSProperties;
const listPad = { padding: 0 } as CSSProperties;

function Usage() {
    const [tab, setTab] = useState<'services' | 'processes'>('services');
    return <div className="pn" style={listPad}><nav className="st3"><button type="button" className={tab === 'services' ? 'on' : undefined} aria-pressed={tab === 'services'} onClick={() => setTab('services')}>Services<small>{services.length}</small></button><button type="button" className={tab === 'processes' ? 'on' : undefined} aria-pressed={tab === 'processes'} onClick={() => setTab('processes')}>Top processes<small>{processCount}</small></button></nav>
        {topProcesses.map(([name, group, cores, memory, pid]) => <div className="pli" key={pid}><div className="t"><b>{name}</b><span className="f" /><span>{cores}</span></div><small>{`${group} · ${memory} · PID ${pid}`}</small></div>)}</div>;
}

export function PhoneLive(props: PhoneProps) {
    return <>
        <Bar {...props} />
        <div className="pal"><b><i className="mi">error</i>{`${alerts.length} alerts`}<span className="f" style={grow} /><small>{updatedAt}</small></b>{alerts.map(([tone, text]) => <span className={`pl ${tone}`} key={text}>{text}</span>)}</div>
        <div className="pn" style={serversPad}><div className="ah" style={serversHead}><b>Managed servers</b><span className="pl ok">Running</span></div>
            {instances.map(instance => <div className={instance.red ? 'psv red' : 'psv '} key={instance.name}><div className="t"><b>{instance.name}</b><small>{instance.players ? `${instance.kind} · ${instance.players} players` : instance.kind}</small><span className="f" /><span>{`${instance.load}%`}</span></div><span className="mt"><span className={instance.red ? 'red' : ''} style={{ width: `${instance.load}%` }} /></span><div className="psk"><span>FPS <b className="">{instance.fps}</b></span><span>AI <b>{instance.ai}</b></span><span>CPU <b>{`${instance.cores} cores`}</b></span><span><b>{instance.memory}</b></span></div></div>)}</div>
        <div className="p2x">{tiles.map(({ phone: [label, value, note] }) => <div className="pn" key={label}><span className="lb">{label}</span><span className="v">{value}</span><small>{note}</small></div>)}</div>
        <div className="pn" style={heatPad}><div className="ah" style={heatHead}><b>CPU per thread</b><span className="mu sm">Load %, then GHz</span><span className="f" /><span className="mu sm">2 threads above 95%</span></div><Heat cells={heat} /></div>
        <div className="chh"><b>Last 15 minutes</b></div>
        {phoneLive.map(chart => <Chart chart={chart} key={chart.title} />)}
        <Usage />
    </>;
}

export function PhoneOp(props: PhoneProps) {
    return <>
        <Bar {...props} />
        <div className="mu sm">{`${op.span} · `}{alertCounts(op.red, op.amber)}</div>
        <div className="mu sm">Dashed gold lines mark server and mission changes. Red and amber bands mark alerts</div>
        {phoneOp.map(chart => <Chart chart={chart} key={chart.title} />)}
    </>;
}
