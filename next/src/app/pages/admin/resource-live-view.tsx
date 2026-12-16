import { useRef, useState } from 'react';
import { useHub } from '../../hubs';
import { useLiveQuery } from '../../live-query';
import { PageFailed, PageLoading } from '../../states';
import type { Layout } from './admin-layout';
import { momentTime, Plot, Spark } from './resource-plot';
import {
    acceptServerReading, alertLevel, alertTarget, appendLive, coreCount, degrees, figure, ghz, groupMission, hostCpuPercent, instanceAi, instanceFps,
    liveCharts, mib, orderedArma, percent, pressure, pruneSnaps, rate, readingRevision, ruleName, runLabel, serverFor, type FpsSnap,
    type ArmaSample, type ResourceSample, type ResourcesLive, type RunningServer
} from './resource-model';
import { UsageTables } from './resource-tables';

const heatColour = (load: number | null) => load === null ? 'rgba(255,240,210,.08)' : load >= 95 ? '#d04444' : load >= 75 ? '#e8b540' : `rgba(79,134,198,${(0.25 + load / 100 * 0.75).toFixed(2)})`;
const loadRules = ['arma-main-thread', 'arma-stuck'];
const sum = (values: (number | null)[]) => values.reduce<number>((total, value) => total + (value ?? 0), 0);

function Heat({ sample, phone }: { sample: ResourceSample; phone: boolean }) {
    const hot = sample.host.cores.filter(core => (core ?? 0) > 95).length;
    return <div className="pn" style={{ padding: '14px 16px' }}><div className="ah" style={{ padding: '0 0 10px' }}><b>CPU per thread</b><span className="mu sm">{phone ? 'Load %, then GHz' : 'Load % above each thread, clock GHz below'}</span><span className="f" /><span className="mu sm">{`${hot} ${hot === 1 ? 'thread' : 'threads'} above 95%`}</span></div>
        <div className="hm2" style={phone ? undefined : { gridTemplateColumns: `repeat(${Math.max(1, sample.host.cores.length)}, minmax(0,1fr))` }}>{sample.host.cores.map((core, index) => <div key={index} title={`Thread ${index}: ${percent(core)} at ${ghz(sample.host.coreMhz?.[index])} GHz`}><span>{core ?? '–'}</span><i style={{ background: heatColour(core) }} /><small>{ghz(sample.host.coreMhz?.[index])}</small></div>)}</div></div>;
}

function ServerRow({ arma, level, bar, tablet, fps, ai }: { arma: ArmaSample; level: string; bar: string; tablet: boolean; fps: number | null; ai: number | null }) {
    const client = arma.role === 'hc';
    const name = <span className={client ? 'in' : ''}><b>{arma.label}</b><small>{client ? 'headless client' : 'server'}</small></span>;
    const load = <span className="ld"><span className="mt"><span className={bar} style={{ width: `${Math.min(100, arma.mainThread ?? 0)}%` }} /></span><span>{percent(arma.mainThread)}</span></span>;
    const figures = <><span>{figure(fps)}</span><span>{figure(ai)}</span></>;
    const thread = arma.busiestOther === null ? '–' : `${percent(arma.busiestOther)} ${arma.busiestOtherName ?? ''}`.trim();
    if (tablet) return <div className={level === 'red' ? 'r red' : 'r'}>{name}{load}{figures}<span>{arma.players ?? ''}</span><span className={client ? 'sub in' : 'sub'}>Busiest thread <b>{thread}</b> · CPU <b>{coreCount(arma.cpu)}</b> · Memory <b>{mib(arma.rssMiB)}</b></span></div>;
    return <div className={level === 'red' ? 'r red' : 'r'}>{name}{load}{figures}<span>{percent(arma.busiestOther)}<small>{arma.busiestOtherName ?? ''}</small></span><span>{coreCount(arma.cpu)}</span><span>{mib(arma.rssMiB)}</span><span>{arma.players ?? ''}</span></div>;
}

function Servers({ sample, layout, servers }: { sample: ResourceSample; layout: Layout; servers: RunningServer[] }) {
    const runs = [...new Set(sample.arma.map(arma => arma.run))].sort((left, right) => left === 'op' ? -1 : right === 'op' ? 1 : left.localeCompare(right));
    if (!runs.length) return <div className="pn am2" style={{ padding: '12px 16px' }}><div className="ah" style={{ padding: 0 }}><b>Managed servers</b><span className="pl grey">Stopped</span></div></div>;
    const level = (target: string) => alertLevel(sample.alerts, target) ?? '';
    const bar = (target: string) => alertLevel(sample.alerts.filter(alert => loadRules.includes(alert.rule)), target) ?? '';
    return <>{runs.map(run => {
        const instances = orderedArma(sample.arma.filter(arma => arma.run === run));
        const title = run === 'op' ? 'Managed servers' : `Untracked Arma: ${runLabel(run)}`;
        const reading = (arma: ArmaSample) => { const server = serverFor(arma, servers); return { fps: instanceFps(arma, server), ai: instanceAi(arma, server) }; };
        if (layout === 'phone') return <div className="pn" style={{ padding: '4px 0' }} key={run}>
            <div className="ah" style={{ padding: '8px 14px 4px' }}><b>{title}</b><span className="pl ok">Running</span></div>
            {instances.map(arma => {
                const { fps, ai } = reading(arma);
                const role = arma.role === 'hc' ? 'headless client' : 'server';
                return <div className={level(arma.series) === 'red' ? 'psv red' : 'psv'} key={arma.series}>
                    <div className="t"><b>{arma.label}</b><small>{arma.players !== null ? `${role} · ${arma.players} players` : role}</small>
                        <span className="f" /><span>{percent(arma.mainThread)}</span></div>
                    <span className="mt"><span className={bar(arma.series)} style={{ width: `${Math.min(100, arma.mainThread ?? 0)}%` }} /></span>
                    <div className="psk"><span>FPS <b>{figure(fps)}</b></span><span>AI <b>{figure(ai)}</b></span>
                        <span>CPU <b>{coreCount(arma.cpu)}</b></span><span><b>{mib(arma.rssMiB)}</b></span></div>
                </div>;
            })}
        </div>;
        const tablet = layout === 'tablet';
        const heads = tablet ? ['Instance', 'Server load', 'FPS', 'AI', 'Players'] : ['Instance', 'Server load', 'FPS', 'AI', 'Busiest other thread', 'CPU', 'Memory', 'Players'];
        const mission = groupMission(instances, servers);
        return <div className="pn am2" style={{ padding: '0 0 4px' }} key={run}>
            <div className="ah" style={{ padding: '12px 16px 2px' }}><b>{title}</b><span className="pl ok">Running</span><span className="f" />
                <span className="mu sm">{mission ?? `${instances.length} ${instances.length === 1 ? 'instance' : 'instances'}`}</span></div>
            <div><div className="r hd">{heads.map(head => <span key={head}>{head}</span>)}</div>{instances.map(arma => {
                const { fps, ai } = reading(arma);
                return <ServerRow arma={arma} level={level(arma.series)} bar={bar(arma.series)} tablet={tablet} fps={fps} ai={ai} key={arma.series} />;
            })}</div>
        </div>;
    })}</>;
}

function Tiles({ samples, sample, phone }: { samples: ResourceSample[]; sample: ResourceSample; phone: boolean }) {
    const host = sample.host;
    const disk = [...host.disks].sort((left, right) => (right.totalMiB ?? 0) - (left.totalMiB ?? 0))[0];
    const out = sum(host.nets.map(net => net.txKiBs));
    const into = sum(host.nets.map(net => net.rxKiBs));
    const used = host.memTotalMiB - host.memAvailableMiB;
    const tiles = [
        { label: 'CPU', value: percent(hostCpuPercent(host)), note: `${(host.cpu === null ? 0 : host.cpu / 100).toFixed(1)} of ${host.cpus} threads`, color: '#4f86c6', spark: samples.map(item => hostCpuPercent(item.host)), lines: [['Temperature', degrees(host.tctl)], ['Pressure', pressure(host.psiCpu)]] },
        { label: 'Memory', value: mib(used), note: `of ${mib(host.memTotalMiB)}`, color: '#4f86c6', spark: samples.map(item => item.host.memTotalMiB - item.host.memAvailableMiB), lines: [['Swap', `${mib(host.swapUsedMiB)} of ${mib(host.swapTotalMiB)}`], ['Pressure', pressure(host.psiMemory)]] },
        { label: 'Disks', value: disk ? mib(disk.freeMiB) : '–', note: disk ? `free on ${disk.mount}` : 'no disks', color: '#6cbf84', spark: samples.map(item => sum(item.host.disks.map(entry => entry.writeKiBs))), lines: [...host.disks.filter(entry => entry !== disk).map(entry => [entry.mount, `${mib(entry.freeMiB)} free`]), ['Write', rate(sum(host.disks.map(entry => entry.writeKiBs)))], ['IO pressure', pressure(host.psiIo)]].slice(0, 2) },
        { label: 'Network', value: rate(out), note: 'out', color: '#5fc4c4', spark: samples.map(item => sum(item.host.nets.map(net => net.txKiBs))), lines: [['In', rate(into)], ...host.nets.map(net => [net.name, rate((net.rxKiBs ?? 0) + (net.txKiBs ?? 0))])].slice(0, 2) }
    ];
    if (phone) return <div className="p2x">{tiles.map(tile => <div className="pn" key={tile.label}><span className="lb">{tile.label}</span><span className="v">{tile.value}</span><small>{`${tile.note}${tile.lines[0] ? ` · ${tile.lines[0][0].toLowerCase()} ${tile.lines[0][1]}` : ''}`}</small></div>)}</div>;
    return <div className="ht">{tiles.map(tile => <div className="pn" key={tile.label}><span className="lb">{tile.label}<span className="f" /></span><span className="v">{`${tile.value} `}<small>{tile.note}</small></span><Spark values={tile.spark} color={tile.color} />{tile.lines.map(([name, value]) => <span className="ln" key={name}>{name}<b>{value}</b></span>)}</div>)}</div>;
}

function Live({ live, layout, snaps }: { live: ResourcesLive; layout: Layout; snaps: FpsSnap[] }) {
    const [selectedTime, setSelectedTime] = useState<number>();
    const sample = live.latest;
    if (!live.supported) return <div className="mu" style={{ padding: '24px 0' }}>Resource monitoring runs only on the Linux host</div>;
    if (!sample) return <div className="mu" style={{ padding: '24px 0' }}>Waiting for the first sample…</div>;
    const phone = layout === 'phone';
    const times = live.samples.map(item => Date.parse(item.at));
    const selectedIndex = selectedTime === undefined ? -1 : times.indexOf(selectedTime);
    const point = selectedIndex < 0 ? undefined : selectedIndex;
    const setPoint = (index?: number) => setSelectedTime(index === undefined ? undefined : times[index]);
    const charts = liveCharts(live.samples, snaps, phone);
    const alerts = sample.alerts;
    const pills = alerts.map(alert => <span className={`pl ${alert.level}`} key={alert.rule + alert.target}>{`${ruleName(alert.rule)} · ${alertTarget(sample, alert)}${alert.detail ? ` · ${alert.detail}` : ''}`}</span>);
    return <>
        {phone ? alerts.length ? <div className="pal"><b><i className="mi">error</i>{`${alerts.length} ${alerts.length === 1 ? 'alert' : 'alerts'}`}<span className="f" style={{ flex: 1 }} /><small>{momentTime(Date.parse(sample.at))}</small></b>{pills}</div> : null
            : <div className={alerts.length ? 'hb' : 'hb ok'}>{alerts.length ? <b><i className="mi">error</i>{`${alerts.length} ${alerts.length === 1 ? 'alert' : 'alerts'}`}</b> : <b className="ok"><i className="mi">check_circle</i>No alerts</b>}{pills}<span className="f" /><span className="mu">{`Updated ${momentTime(Date.parse(sample.at))} · every ${sample.interval} s`}</span></div>}
        <Servers sample={sample} layout={layout} servers={live.servers ?? []} />
        <Tiles samples={live.samples} sample={sample} phone={phone} />
        <Heat sample={sample} phone={phone} />
        <div className="chh"><b>Last 15 minutes</b>{phone ? null : <span>Hover a chart to see that moment on every chart</span>}</div>
        {phone ? charts.map(chart => <Plot chart={chart} times={times} width={343} height={120} key={chart.title} />)
            : <div className="ch3 c3">{charts.map(chart => <Plot chart={chart} times={times} width={400} height={140} point={point} onPoint={setPoint} key={chart.title} />)}</div>}
        <UsageTables sample={sample} phone={phone} />
    </>;
}

export function LiveView({ layout }: { layout: Layout }) {
    const [snaps, setSnaps] = useState<FpsSnap[]>([]);
    const record = (at: string | undefined, servers: RunningServer[] | undefined) => {
        if (at && servers) setSnaps(current => [...pruneSnaps(current, at), { at, servers }]);
    };
    const observed = useRef<string | undefined>(undefined);
    const { query, publish } = useLiveQuery<ResourcesLive>('/resources/live', data => record(data.latest?.at, data.servers));
    useHub('resources', {
        ReceiveResourceSample: next => {
            const sample = next as ResourceSample;
            observed.current = sample.at;
            publish(current => {
                if (current.latest && Date.parse(current.latest.at) > Date.parse(sample.at)) return current;
                return { ...current, samples: appendLive(current.samples, sample), latest: sample };
            });
        },
        ReceiveRunningServers: (...args: unknown[]) => {
            const at = observed.current;
            observed.current = undefined;
            const servers = args[0] as RunningServer[];
            const revision = readingRevision(args);
            publish(current => {
                if (!acceptServerReading(current.serversRevision, revision)) return current;
                const known = current.serversRevision ?? 0;
                const stale = at !== undefined && !!current.latest && Date.parse(current.latest.at) > Date.parse(at);
                if (at && !stale) record(at, servers);
                if (stale && revision <= known) return current;
                return { ...current, servers, serversRevision: revision > known ? revision : known };
            });
        }
    }, () => void query.refetch());
    if (query.isPending) return <PageLoading />;
    if (query.isError) return <PageFailed title="Resources did not load" detail={query.error?.error} onRetry={() => void query.refetch()} />;
    return <Live live={query.data} layout={layout} snaps={snaps} />;
}
