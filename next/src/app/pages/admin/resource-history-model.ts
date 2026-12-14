import { coreCount, degrees, mib, percent, pressure, serverLoadNote, type ChartBand, type ChartData, type ResourceEvent, type ResourceHistory } from './resource-model';

type Definition = { title: string; info?: string; unit: string; max: number | null; matches: (key: string) => boolean; field: 'avg' | 'max'; scale: number; rules: string[] };

const gib = 1 / 1024;

const definitions: Definition[] = [
    { title: 'Arma server load (peak)', info: serverLoadNote, unit: '%', max: 100, matches: key => key.startsWith('arma.') && key.endsWith('.main'), field: 'max', scale: 1, rules: ['arma-main-thread', 'arma-stuck'] },
    { title: 'Players', unit: '', max: null, matches: key => key.startsWith('arma.') && key.endsWith('.players'), field: 'avg', scale: 1, rules: [] },
    { title: 'Arma CPU (cores)', unit: '', max: null, matches: key => key.startsWith('arma.') && key.endsWith('.cpu'), field: 'avg', scale: 0.01, rules: [] },
    { title: 'Host CPU', unit: '%', max: 100, matches: key => key === 'host.cpu', field: 'avg', scale: 1, rules: ['host-cpu'] },
    { title: 'Memory (GiB)', unit: '', max: null, matches: key => key === 'host.memory' || key === 'host.swap', field: 'max', scale: gib, rules: ['memory-available', 'swap-growth', 'rss-growth'] },
    { title: 'Services and VMs CPU (cores)', unit: '', max: null, matches: key => key.startsWith('group.') && key.endsWith('.cpu'), field: 'avg', scale: 0.01, rules: ['vm-cpu', 'process-cpu'] },
    { title: 'Pressure', unit: '', max: null, matches: key => key.startsWith('psi.'), field: 'max', scale: 0.01, rules: ['psi-cpu', 'psi-memory'] },
    { title: 'Disk (MiB/s)', unit: '', max: null, matches: key => key.startsWith('disk.') && (key.endsWith('.read') || key.endsWith('.write')), field: 'avg', scale: gib, rules: ['disk-sleep', 'disk-free'] },
    { title: 'Network (MiB/s)', unit: '', max: null, matches: key => key.startsWith('net.'), field: 'avg', scale: gib, rules: [] },
    { title: 'Temperatures (°C)', unit: '', max: null, matches: key => key === 'temp.tctl' || (key.startsWith('disk.') && key.endsWith('.temp')), field: 'max', scale: 0.1, rules: ['tctl', 'nvme-temp'] }
];

const scaled = (value: number | null, scale: number) => value === null ? null : Math.round(value * scale * 100) / 100;

export function eventBands(events: ResourceEvent[], now: number): ChartBand[] {
    return events.map(event => ({ from: Date.parse(event.start), to: event.end ? Date.parse(event.end) : now, level: event.level }));
}

export function historyCharts(history: ResourceHistory, events: ResourceEvent[], now: number): ChartData[] {
    const keys = Object.keys(history.series);
    return definitions.map(definition => ({
        title: definition.title, info: definition.info, unit: definition.unit, max: definition.max,
        lines: keys.filter(definition.matches).map(key => history.series[key]).map(series => ({ label: series.label, values: series[definition.field].map(value => scaled(value, definition.scale)) })),
        bands: eventBands(events.filter(event => definition.rules.includes(event.rule)), now)
    })).filter(chart => chart.lines.length > 0);
}

const peakFormats: Record<string, (value: number) => string> = {
    'arma-main-thread': value => `${value}% of a core`, 'arma-stuck': value => `${value}% of a core`, 'host-cpu': percent, 'vm-cpu': value => `${value}% of vCPUs`,
    'memory-available': value => `${value}% free`, 'disk-free': value => `${value}% free`, 'psi-cpu': pressure, 'psi-memory': pressure,
    'swap-growth': value => `+${mib(value)}`, 'rss-growth': value => `+${mib(value)}`, 'process-cpu': coreCount, tctl: degrees, 'nvme-temp': degrees
};

export const peakText = (rule: string, peak: number | null) => peak === null ? '–' : (peakFormats[rule] ?? String)(peak);

export function duration(event: ResourceEvent, now: number): string {
    const end = event.end ? Date.parse(event.end) : now;
    const seconds = Math.max(0, Math.round((end - Date.parse(event.start)) / 1000));
    return seconds >= 120 ? `${Math.round(seconds / 60)} min` : `${seconds} s`;
}
