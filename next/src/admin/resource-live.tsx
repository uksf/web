import { type CSSProperties, useState } from 'react';
import charts from './resource-charts.json';
import { Chart, Heat, Spark, type ChartSpec, type Moment } from './resource-chart';
import { alerts, hoverSample, instances, processCount, services, tiles, topProcesses, updatedAt, type Instance } from './resource-fixture';
import type { Layout } from './frame';

export const liveCharts = charts.live as ChartSpec[];
const heat = charts.heat as [number, string, string][];

const pad = (value: number) => String(value).padStart(2, '0');

export function momentAt(index: number): Moment {
    const seconds = index * 10;
    return { index, time: `20:${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}` };
}

const meter = (instance: Instance) => <span className="mt"><span className={instance.red ? 'red' : ''} style={{ width: `${instance.load}%` }} /></span>;

function InstanceRow({ instance, first, tablet }: { instance: Instance; first: boolean; tablet: boolean }) {
    const name = <span className={first ? '' : 'in'}><b>{instance.name}</b><small>{instance.kind}</small></span>;
    const load = <span className="ld">{meter(instance)}<span>{`${instance.load}%`}</span></span>;
    const players = <span>{instance.players}</span>;
    if (tablet) return <div className={instance.red ? 'r red' : 'r'}>{name}{load}<span className="">{instance.fps}</span><span>{instance.ai}</span>{players}<span className={first ? 'sub' : 'sub in'}>Busiest thread <b>{`${instance.thread[0]} ${instance.thread[1]}`}</b> · CPU <b>{`${instance.cores} cores`}</b> · Memory <b>{instance.memory}</b></span></div>;
    return <div className={instance.red ? 'r red' : 'r'}>{name}{load}<span className="">{instance.fps}</span><span>{instance.ai}</span><span>{instance.thread[0]}<small>{instance.thread[1]}</small></span><span>{instance.cores}<small>cores</small></span><span>{instance.memory}</span>{players}</div>;
}

const panelPad = { padding: '0 0 4px' } as CSSProperties;
const headPad = { padding: '12px 16px 2px' } as CSSProperties;
const heatPad = { padding: '14px 16px' } as CSSProperties;
const heatHead = { padding: '0 0 10px' } as CSSProperties;

function Servers({ tablet }: { tablet: boolean }) {
    const heads = tablet ? ['Instance', 'Server load', 'FPS', 'AI', 'Players'] : ['Instance', 'Server load', 'FPS', 'AI', 'Busiest other thread', 'CPU', 'Memory', 'Players'];
    return <div className="pn am2" style={panelPad}><div className="ah" style={headPad}><b>Managed servers</b><span className="pl ok">Running</span><span className="f" /><span className="mu sm">Iron Wake 2 · started 18:52</span></div><div><div className="r hd">{heads.map(head => <span key={head}>{head}</span>)}</div>{instances.map((instance, index) => <InstanceRow instance={instance} first={index === 0} tablet={tablet} key={instance.name} />)}</div></div>;
}

const serviceHeads: [string, string][] = [['Name', '26%'], ['CPU', '16%'], ['Memory', '16%'], ['Disk read', '14%'], ['Disk write', '14%'], ['Tasks', '12%']];
const processHeads: [string, string][] = [['Process', '30%'], ['Group', '22%'], ['CPU', '16%'], ['Memory', '16%'], ['PID', '16%']];

function Head({ heads }: { heads: [string, string][] }) {
    return <tr>{heads.map(([name, width]) => name === 'CPU' ? <th className="s" style={{ width }} key={name}>CPU<i className="mi">arrow_downward</i></th> : <th className="" style={{ width }} key={name}>{name}</th>)}</tr>;
}

function Usage() {
    const [tab, setTab] = useState<'services' | 'processes'>('services');
    const rows = tab === 'services'
        ? services.map(([name, cores, coresNote, memory, memoryNote, read, write, tasks]) => <tr className="" key={name}><td className="b">{name}</td><td className="">{cores}<small>{coresNote}</small></td><td className="">{memory}<small>{memoryNote}</small></td><td className="">{read}</td><td className="">{write}</td><td className="">{tasks}</td></tr>)
        : topProcesses.map(([name, group, cores, memory, pid]) => <tr key={pid}><td className="b">{name}</td><td>{group}</td><td>{cores}</td><td>{memory}</td><td>{pid}</td></tr>);
    return <div className="pn tp"><nav className="st3"><button type="button" className={tab === 'services' ? 'on' : ''} aria-pressed={tab === 'services'} onClick={() => setTab('services')}>Services and VMs<small>{services.length}</small></button><button type="button" className={tab === 'processes' ? 'on' : ''} aria-pressed={tab === 'processes'} onClick={() => setTab('processes')}>Top processes<small>{processCount}</small></button></nav><table className="tb "><thead><Head heads={tab === 'services' ? serviceHeads : processHeads} /></thead><tbody>{rows}</tbody></table></div>;
}

export function LiveBody({ layout, hover }: { layout: Layout; hover?: boolean }) {
    const [point, setPoint] = useState<number | undefined>(hover ? hoverSample.index : undefined);
    const moment = point === undefined ? undefined : momentAt(point);
    return <>
        <div className="hb"><b><i className="mi">error</i>{`${alerts.length} alerts`}</b>{alerts.map(([tone, text]) => <span className={`pl ${tone}`} key={text}>{text}</span>)}<span className="f" /><span className="mu">{`Updated ${updatedAt} · every 2 s`}</span></div>
        <Servers tablet={layout === 'tablet'} />
        <div className="ht">{tiles.map(tile => <div className="pn" key={tile.label}><span className="lb">{tile.label}<span className="f" /></span><span className="v">{`${tile.value} `}<small>{tile.note}</small></span><Spark ys={charts.sparks[tiles.indexOf(tile)]} color={tile.color} />{tile.lines.map(([name, value]) => <span className="ln" key={name}>{name}<b>{value}</b></span>)}</div>)}</div>
        <div className="pn" style={heatPad}><div className="ah" style={heatHead}><b>CPU per thread</b><span className="mu sm">Load % above each thread, clock GHz below</span><span className="f" /><span className="mu sm">2 threads above 95%</span></div><Heat cells={heat} /></div>
        <div className="chh"><b>Last 15 minutes</b><span>Hover a chart to see that moment on every chart</span></div>
        <div className="ch3 c3">{liveCharts.map((chart, index) => <Chart chart={chart} key={chart.title} onPoint={setPoint} moment={moment && { ...moment, readings: point === hoverSample.index ? hoverSample.readings[index] : undefined }} />)}</div>
        <Usage />
    </>;
}

export { heat };
