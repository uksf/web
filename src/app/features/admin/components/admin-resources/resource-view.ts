import { ActiveAlert, AlertLevel, ArmaSample, HostSample, ResourceRun, ResourceSample } from '@app/features/admin/models/resources';

export interface ArmaRunView {
    key: string;
    title: string;
    servers: ArmaServerView[];
}

export interface ArmaServerView {
    server: ArmaSample | null;
    clients: ArmaSample[];
}

export interface TimeRange {
    from: Date;
    to: Date;
}

export const serverLoadNote = 'Main game thread busy time, % of one core. Near 100% the server falls behind and players see lag.';
export const liveWindowMs = 15 * 60 * 1000;
export const opRunKey = 'op';

export function hostCpuPercent(host: HostSample): number | null {
    return host.cpu === null || host.cpus === 0 ? null : Math.round(host.cpu / host.cpus);
}

export function cores(centicores: number | null): string {
    return centicores === null ? '–' : (centicores / 100).toFixed(2);
}

export function mib(value: number | null): string {
    if (value === null) {
        return '–';
    }
    return value >= 1024 ? `${(value / 1024).toFixed(1)} GiB` : `${value} MiB`;
}

export function rate(kibs: number | null): string {
    if (kibs === null) {
        return '–';
    }
    return kibs >= 1024 ? `${(kibs / 1024).toFixed(1)} MiB/s` : `${kibs} KiB/s`;
}

export function degrees(tenths: number | null): string {
    return tenths === null ? '–' : `${(tenths / 10).toFixed(1)} °C`;
}

export function pressure(hundredths: number | null): string {
    return hundredths === null ? '–' : (hundredths / 100).toFixed(2);
}

export function percent(value: number | null): string {
    return value === null ? '–' : `${value}%`;
}

export function clock(mhz: number | null | undefined): string {
    return mhz == null ? '–' : (mhz / 1000).toFixed(1);
}

export function ghz(mhz: number | null | undefined): string {
    return mhz == null ? '–' : `${(mhz / 1000).toFixed(1)} GHz`;
}

export function coreCount(centicores: number | null): string {
    if (centicores === null) {
        return '–';
    }
    const value = centicores / 100;
    return `${value.toFixed(value >= 10 ? 1 : 2)} ${value === 1 ? 'core' : 'cores'}`;
}

export function share(part: number | null, whole: number | null, digits = 1): number | null {
    return part === null || !whole ? null : Number(((part / whole) * 100).toFixed(digits));
}

const ruleNames: Record<string, string> = {
    'arma-main-thread': 'Arma server overloaded',
    'arma-stuck': 'Arma server stuck',
    'disk-sleep': 'Process blocked on disk',
    'host-cpu': 'Host CPU high',
    'psi-cpu': 'CPU pressure',
    'memory-available': 'Memory low',
    'swap-growth': 'Swap growing',
    'psi-memory': 'Memory pressure',
    'vm-cpu': 'VM CPU high',
    'disk-free': 'Disk space low',
    tctl: 'CPU hot',
    'nvme-temp': 'Disk hot',
    'process-cpu': 'Process CPU high',
    'rss-growth': 'Process memory growing'
};

export function ruleName(rule: string): string {
    return ruleNames[rule] ?? rule;
}

const peakFormats: Record<string, (value: number) => string> = {
    'arma-main-thread': (value) => `${value}% of a core`,
    'arma-stuck': (value) => `${value}% of a core`,
    'host-cpu': percent,
    'vm-cpu': (value) => `${value}% of vCPUs`,
    'memory-available': (value) => `${value}% free`,
    'disk-free': (value) => `${value}% free`,
    'psi-cpu': pressure,
    'psi-memory': pressure,
    'swap-growth': (value) => `+${mib(value)}`,
    'rss-growth': (value) => `+${mib(value)}`,
    'process-cpu': coreCount,
    tctl: degrees,
    'nvme-temp': degrees
};

export function peakText(rule: string, peak: number | null): string {
    if (peak === null) {
        return '–';
    }
    return (peakFormats[rule] ?? String)(peak);
}

export function tile(text: string): string {
    return text === '–' ? 'not available' : text;
}

const ukFormat = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
});

export function ukTime(value: string | number | Date): string {
    return ukFormat.format(new Date(value));
}

export function alertLevel(alerts: ActiveAlert[], target: string): AlertLevel | null {
    const matching = alerts.filter((alert) => alert.target === target);
    if (matching.some((alert) => alert.level === 'red')) {
        return 'red';
    }
    return matching.length > 0 ? 'amber' : null;
}

export function alertTarget(sample: ResourceSample, alert: ActiveAlert): string {
    const arma = sample.arma.find((instance) => instance.series === alert.target);
    const process = sample.processes.find((item) => String(item.pid) === alert.target);
    return arma?.label ?? (process ? `${process.name} (${process.pid})` : alert.target);
}

export function armaRuns(arma: ArmaSample[]): ArmaRunView[] {
    const runs = new Map<string, ArmaSample[]>();
    for (const instance of arma) {
        runs.set(instance.run, [...(runs.get(instance.run) ?? []), instance]);
    }

    return [...runs.entries()]
        .sort(([left], [right]) => (left === opRunKey ? -1 : right === opRunKey ? 1 : left.localeCompare(right)))
        .map(([key, instances]) => ({ key, title: runTitle(key), servers: armaServers(instances) }));
}

function runTitle(key: string): string {
    if (key === opRunKey) {
        return 'Managed servers';
    }
    return `Untracked Arma: ${runLabel(key)}`;
}

export function runLabel(key: string): string {
    const parts = key.split('/').filter((part) => part.length > 0);
    const leaf = parts.pop() ?? key;
    return leaf.toLowerCase() === 'profiles' && parts.length > 0 ? parts.pop() : leaf;
}

function armaServers(instances: ArmaSample[]): ArmaServerView[] {
    const servers = instances.filter((instance) => instance.role === 'server').sort((left, right) => left.label.localeCompare(right.label));
    const clients = instances.filter((instance) => instance.role === 'hc');
    const views: ArmaServerView[] = servers.map((server) => ({
        server,
        clients: clients.filter((client) => client.series.startsWith(`${server.series}:hc`))
    }));
    const claimed = new Set(views.flatMap((view) => view.clients));
    const orphans = clients.filter((client) => !claimed.has(client)).sort((left, right) => left.label.localeCompare(right.label));
    if (views.length === 1 && orphans.length > 0) {
        return [{ server: views[0].server, clients: [...views[0].clients, ...orphans] }];
    }
    return orphans.length > 0 ? [...views, { server: null, clients: orphans }] : views;
}

export function appendLive(samples: ResourceSample[], sample: ResourceSample): ResourceSample[] {
    const at = Date.parse(sample.at);
    const kept = samples.filter((existing) => at - Date.parse(existing.at) <= liveWindowMs && existing.at !== sample.at);
    return [...kept, sample];
}

export interface LiveChart {
    title: string;
    note?: string;
    unit: string;
    max: number | null;
    lines: { label: string; values: (number | null)[] }[];
}

export function liveCharts(samples: ResourceSample[]): LiveChart[] {
    const armaSeries = new Map<string, string>();
    for (const sample of samples) {
        for (const arma of sample.arma) {
            armaSeries.set(arma.series, arma.label);
        }
    }
    const arma = (series: string, pick: (instance: ArmaSample) => number | null) =>
        samples.map((sample) => {
            const instance = sample.arma.find((candidate) => candidate.series === series);
            return instance ? pick(instance) : null;
        });
    const charts: LiveChart[] = [
        { title: 'Host CPU', unit: '%', max: 100, lines: [{ label: 'Host CPU', values: samples.map((sample) => hostCpuPercent(sample.host)) }] },
        {
            title: 'Memory used (GiB)',
            unit: '',
            max: null,
            lines: [
                {
                    label: 'Memory',
                    values: samples.map((sample) => Math.round(((sample.host.memTotalMiB - sample.host.memAvailableMiB) / 1024) * 10) / 10)
                },
                { label: 'Swap', values: samples.map((sample) => Math.round((sample.host.swapUsedMiB / 1024) * 10) / 10) }
            ]
        },
        {
            title: 'Arma server load',
            note: serverLoadNote,
            unit: '%',
            max: 100,
            lines: [...armaSeries].map(([series, label]) => ({ label, values: arma(series, (instance) => instance.mainThread) }))
        }
    ];
    return charts.filter((chart) => chart.lines.length > 0);
}

export function runRange(run: ResourceRun, now: Date): TimeRange {
    return { from: new Date(run.start), to: run.end ? new Date(run.end) : now };
}

export function lastHours(hours: number, now: Date): TimeRange {
    return { from: new Date(now.getTime() - hours * 3600 * 1000), to: now };
}
