export type DiskSample = { mount: string; totalMiB: number | null; freeMiB: number | null; readKiBs: number | null; writeKiBs: number | null; temp: number | null };
export type NetSample = { name: string; rxKiBs: number | null; txKiBs: number | null };
export type HostSample = { cpus: number; cpu: number | null; cores: (number | null)[]; coreMhz?: (number | null)[]; memTotalMiB: number; memAvailableMiB: number; swapTotalMiB: number; swapUsedMiB: number; psiCpu: number | null; psiMemory: number | null; psiIo: number | null; tctl: number | null; disks: DiskSample[]; nets: NetSample[] };
export type GroupSample = { name: string; kind: string; cpu: number | null; memMiB: number | null; readKiBs: number | null; writeKiBs: number | null; tasks: number | null; vcpuAllocated: number | null; memAllocatedMiB: number | null; stopped: boolean };
export type ArmaSample = { series: string; label: string; run: string; managed: boolean; role: 'server' | 'hc'; pid: number; started: string; cpu: number | null; rssMiB: number; mainThread: number | null; busiestOther: number | null; busiestOtherName: string | null; players: number | null; state: string | null };
export type ProcessSample = { pid: number; name: string; cpu: number | null; rssMiB: number; state: string; blocked: string | null; group: string };
export type ActiveAlert = { rule: string; target: string; level: 'amber' | 'red'; detail: string };
export type ResourceSample = { at: string; interval: number; host: HostSample; groups: GroupSample[]; arma: ArmaSample[]; processes: ProcessSample[]; collectorMs: number | null; alerts: ActiveAlert[] };
export type HeadlessFps = { name: string; fps: number | null };
export type RunningServer = { id: string; name: string; fps: number | null; aiCount: number; mission: string | null; startedAt: string | null; headless: HeadlessFps[] };
export type ResourcesLive = { supported: boolean; storing: boolean; samples: ResourceSample[]; latest: ResourceSample | null; servers?: RunningServer[]; serversRevision?: number; serversSampleAt?: string | null };

export const readingSampleAt = (args: unknown[]): string | undefined => typeof args[2] === 'string' && args[2] ? args[2] : undefined;
export const snapshotSampleAt = (data: ResourcesLive): string | undefined => Object.hasOwn(data, 'serversSampleAt') ? data.serversSampleAt ?? undefined : data.latest?.at;

export const acceptServerReading = (known: number | undefined, revision: number): boolean => {
    const current = known ?? 0;
    if (revision <= 0) return current <= 0;
    return current <= 0 || revision >= current;
};
export type ResourceRun = { id: string; kind: 'op' | 'untracked'; runKey: string; label: string; start: string; end: string | null; instances: string[] };
export type ResourceEvent = { id: string; rule: string; target: string; label: string; level: 'amber' | 'red'; start: string; end: string | null; peak: number | null; detail: string; lastSeen: string };
export type HistorySeries = { label: string; unit: string; avg: (number | null)[]; min: (number | null)[]; max: (number | null)[] };
export type ResourceHistory = { times: number[]; series: Record<string, HistorySeries>; downsampled: boolean };

export type ChartLine = { id?: string; label: string; values: (number | null)[] };
export type ChartBand = { from: number; to: number; level: 'amber' | 'red' };
export type ChartData = { title: string; note?: string; info?: string; unit: string; max: number | null; lines: ChartLine[]; bands?: ChartBand[] };

export const serverLoadNote = 'Main game thread busy time, as a % of one core. Near 100% the server falls behind and players see lag.';
export const liveWindowMs = 15 * 60 * 1000;

export const dash = '–';
export const figure = (value: number | null | undefined) => value == null ? dash : String(value);
export const hostCpuPercent = (host: HostSample) => host.cpu === null || host.cpus === 0 ? null : Math.round(host.cpu / host.cpus);
export const percent = (value: number | null) => value === null ? dash : `${value}%`;
export const mib = (value: number | null) => value === null ? dash : value >= 1024 ? `${(value / 1024).toFixed(1)} GiB` : `${value} MiB`;
export const rate = (kibs: number | null) => kibs === null ? dash : kibs >= 1024 ? `${(kibs / 1024).toFixed(1)} MiB/s` : `${kibs} KiB/s`;
export const degrees = (tenths: number | null) => tenths === null ? dash : `${(tenths / 10).toFixed(1)} °C`;
export const pressure = (hundredths: number | null) => hundredths === null ? dash : (hundredths / 100).toFixed(2);
export const ghz = (mhz: number | null | undefined) => mhz == null ? dash : (mhz / 1000).toFixed(1);
export const share = (part: number | null, whole: number | null) => part === null || !whole ? null : Number((part / whole * 100).toFixed(1));

export function coreCount(centicores: number | null): string {
    if (centicores === null) return dash;
    const value = centicores / 100;
    return `${value.toFixed(value >= 10 ? 1 : 2)} ${value === 1 ? 'core' : 'cores'}`;
}

const ruleNames: Record<string, string> = {
    'arma-main-thread': 'Arma server overloaded', 'arma-stuck': 'Arma server stuck', 'disk-sleep': 'Process blocked on disk', 'host-cpu': 'Host CPU high',
    'psi-cpu': 'CPU pressure', 'memory-available': 'Memory low', 'swap-growth': 'Swap growing', 'psi-memory': 'Memory pressure', 'vm-cpu': 'VM CPU high',
    'disk-free': 'Disk space low', tctl: 'CPU hot', 'nvme-temp': 'Disk hot', 'process-cpu': 'Process CPU high', 'rss-growth': 'Process memory growing'
};

export const ruleName = (rule: string) => ruleNames[rule] ?? rule;

export function alertLevel(alerts: ActiveAlert[], target: string): 'red' | 'amber' | null {
    const matching = alerts.filter(alert => alert.target === target);
    if (matching.some(alert => alert.level === 'red')) return 'red';
    return matching.length ? 'amber' : null;
}

export function alertTarget(sample: ResourceSample, alert: ActiveAlert): string {
    const arma = sample.arma.find(instance => instance.series === alert.target);
    const process = sample.processes.find(item => String(item.pid) === alert.target);
    return arma?.label ?? (process ? `${process.name} (${process.pid})` : alert.target);
}

export function runLabel(key: string): string {
    const parts = key.split('/').filter(Boolean);
    const leaf = parts.pop() ?? key;
    return leaf.toLowerCase() === 'profiles' && parts.length ? parts.pop() ?? leaf : leaf;
}

export function orderedArma(arma: ArmaSample[]): ArmaSample[] {
    const servers = arma.filter(item => item.role === 'server').sort((left, right) => left.label.localeCompare(right.label));
    const clients = arma.filter(item => item.role === 'hc');
    const placed = servers.flatMap(server => [server, ...clients.filter(client => client.series.startsWith(`${server.series}:hc`))]);
    return [...placed, ...clients.filter(client => !placed.includes(client))];
}

export function appendLive(samples: ResourceSample[], sample: ResourceSample): ResourceSample[] {
    const at = Date.parse(sample.at);
    return [...samples.filter(existing => at - Date.parse(existing.at) <= liveWindowMs && existing.at !== sample.at), sample];
}

const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const same = (left: string, right: string) => left.toLowerCase() === right.toLowerCase();

const managedServerId = (series: string) => /^gs:([^:]+)(?::hc\d+)?$/.exec(series)?.[1];

export function serverFor(arma: ArmaSample, servers: RunningServer[]): RunningServer | undefined {
    if (!arma.managed) return undefined;
    const id = managedServerId(arma.series);
    return id ? servers.find(server => server.id === id) : undefined;
}

const headlessFps = (server: RunningServer, name: string) => {
    const matches = server.headless.filter(client => same(client.name, name));
    return matches.length === 1 ? matches[0].fps : null;
};

export function instanceFps(arma: ArmaSample, server?: RunningServer): number | null {
    if (!server || !arma.managed) return null;
    return arma.role === 'hc' ? headlessFps(server, arma.label) : server.fps;
}

export function instanceAi(arma: ArmaSample, server?: RunningServer): number | null {
    return arma.role === 'server' ? server?.aiCount ?? null : null;
}

export function missionText(server: RunningServer): string | null {
    if (!server.mission) return null;
    const at = server.startedAt ? Date.parse(server.startedAt) : Number.NaN;
    return Number.isNaN(at) ? server.mission : `${server.mission} · started ${clock.format(at)}`;
}

export function groupMission(instances: ArmaSample[], servers: RunningServer[]): string | null {
    const seen = new Set<string>();
    const lines: string[] = [];
    for (const arma of instances) {
        const server = serverFor(arma, servers);
        if (!server || seen.has(server.id)) continue;
        seen.add(server.id);
        const line = missionText(server);
        if (line) lines.push(line);
    }
    return lines.length ? lines.join(' · ') : null;
}

const round1 = (value: number) => Math.round(value * 10) / 10;

export type FpsSnap = { at: string; servers: RunningServer[] };

export function pruneSnaps(snaps: FpsSnap[], at: string): FpsSnap[] {
    const now = Date.parse(at);
    return snaps.filter(snap => snap.at !== at && now - Date.parse(snap.at) <= liveWindowMs);
}

type ReadingLine = { id: string; label: string; server: string; client?: string };

function readingLines(samples: { at: string }[], snaps: FpsSnap[], clients: boolean, pick: (server: RunningServer) => number | null): ChartLine[] {
    const shown = snaps.filter(snap => samples.some(sample => sample.at === snap.at));
    const lines = new Map<string, ReadingLine>();
    for (const snap of shown) for (const server of snap.servers) {
        lines.set(`gs:${server.id}`, { id: `gs:${server.id}`, label: server.name, server: server.id });
        if (clients) for (const client of server.headless) {
            const id = `gs:${server.id}/${client.name.toLowerCase()}`;
            lines.set(id, { id, label: client.name, server: server.id, client: client.name });
        }
    }
    return [...lines.values()].map(line => ({ id: line.id, label: line.label, values: samples.map(sample => {
        const server = shown.find(snap => snap.at === sample.at)?.servers.find(item => item.id === line.server);
        if (!server) return null;
        return line.client === undefined ? pick(server) : headlessFps(server, line.client);
    }) }));
}

const sinceOpened = 'Live since this page opened';

export function liveCharts(samples: ResourceSample[], snaps: FpsSnap[], phone: boolean): ChartData[] {
    const series = new Map<string, string>();
    for (const sample of samples) for (const arma of sample.arma) series.set(arma.series, arma.label);
    const load = [...series].map(([id, label]) => ({
        id, label, values: samples.map(sample => sample.arma.find(item => item.series === id)?.mainThread ?? null)
    }));
    const memory = { id: 'memory', label: 'Memory', values: samples.map(sample => round1((sample.host.memTotalMiB - sample.host.memAvailableMiB) / 1024)) };
    const swap = { id: 'swap', label: 'Swap', values: samples.map(sample => round1(sample.host.swapUsedMiB / 1024)) };
    const nets = (pick: (net: NetSample) => number | null) => samples.map(sample => round1(sample.host.nets.reduce((total, net) => total + (pick(net) ?? 0), 0) / 1024));
    const charts: ChartData[] = [
        { title: 'Arma server load', info: serverLoadNote, unit: '%', max: 100, lines: load },
        { title: 'Server FPS', note: sinceOpened, unit: '', max: null, lines: readingLines(samples, snaps, true, server => server.fps) },
        ...phone ? [] : [{ title: 'AI units', note: sinceOpened, unit: '', max: null, lines: readingLines(samples, snaps, false, server => server.aiCount) }],
        { title: 'Host CPU', unit: '%', max: 100, lines: [{ id: 'host-cpu', label: 'Host CPU', values: samples.map(sample => hostCpuPercent(sample.host)) }] },
        { title: 'Memory used (GiB)', unit: '', max: null, lines: phone ? [memory] : [memory, swap] },
        ...phone ? [] : [{ title: 'Network (MiB/s)', unit: '', max: null, lines: [{ id: 'net-out', label: 'Out', values: nets(net => net.txKiBs) }, { id: 'net-in', label: 'In', values: nets(net => net.rxKiBs) }] }]
    ];
    return charts.filter(chart => chart.lines.length > 0);
}
