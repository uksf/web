import { ResourceEvent, ResourceHistory } from '@app/features/admin/models/resources';
import { ChartBand, ChartLine } from './resource-chart.component';
import { serverLoadNote } from './resource-view';

export interface ChartView {
    title: string;
    note?: string;
    unit: string;
    max: number | null;
    lines: ChartLine[];
    bands: ChartBand[];
}

interface ChartDefinition {
    title: string;
    note?: string;
    unit: string;
    max: number | null;
    matches: (key: string) => boolean;
    field: 'avg' | 'max';
    scale: number;
    rules: string[];
}

const gib = 1 / 1024;

const definitions: ChartDefinition[] = [
    { title: 'Host CPU', unit: '%', max: 100, matches: (key) => key === 'host.cpu', field: 'avg', scale: 1, rules: ['host-cpu'] },
    {
        title: 'Arma server load (peak)',
        note: serverLoadNote,
        unit: '%',
        max: 100,
        matches: (key) => key.startsWith('arma.') && key.endsWith('.main'),
        field: 'max',
        scale: 1,
        rules: ['arma-main-thread', 'arma-stuck']
    },
    { title: 'Arma CPU (100% = one core)', unit: '%', max: null, matches: (key) => key.startsWith('arma.') && key.endsWith('.cpu'), field: 'avg', scale: 1, rules: [] },
    { title: 'Players', unit: '', max: null, matches: (key) => key.startsWith('arma.') && key.endsWith('.players'), field: 'avg', scale: 1, rules: [] },
    {
        title: 'Memory (GiB)',
        unit: '',
        max: null,
        matches: (key) => key === 'host.memory' || key === 'host.swap',
        field: 'max',
        scale: gib,
        rules: ['memory-available', 'swap-growth', 'rss-growth']
    },
    {
        title: 'Services and VMs CPU (100% = one core)',
        unit: '%',
        max: null,
        matches: (key) => key.startsWith('group.') && key.endsWith('.cpu'),
        field: 'avg',
        scale: 1,
        rules: ['vm-cpu', 'process-cpu']
    },
    { title: 'Pressure', unit: '', max: null, matches: (key) => key.startsWith('psi.'), field: 'max', scale: 0.01, rules: ['psi-cpu', 'psi-memory'] },
    {
        title: 'Disk (MiB/s)',
        unit: '',
        max: null,
        matches: (key) => key.startsWith('disk.') && (key.endsWith('.read') || key.endsWith('.write')),
        field: 'avg',
        scale: gib,
        rules: ['disk-sleep', 'disk-free']
    },
    { title: 'Network (MiB/s)', unit: '', max: null, matches: (key) => key.startsWith('net.'), field: 'avg', scale: gib, rules: [] },
    {
        title: 'Temperatures (°C)',
        unit: '',
        max: null,
        matches: (key) => key === 'temp.tctl' || (key.startsWith('disk.') && key.endsWith('.temp')),
        field: 'max',
        scale: 0.1,
        rules: ['tctl', 'nvme-temp']
    }
];

export function historyCharts(history: ResourceHistory, events: ResourceEvent[], now: Date): ChartView[] {
    const keys = Object.keys(history.series);
    return definitions
        .map((definition) => ({
            title: definition.title,
            note: definition.note,
            unit: definition.unit,
            max: definition.max,
            lines: keys
                .filter(definition.matches)
                .map((key) => history.series[key])
                .map((series) => ({ label: series.label, values: series[definition.field].map((value) => scaled(value, definition.scale)) })),
            bands: eventBands(
                events.filter((event) => definition.rules.includes(event.rule)),
                now
            )
        }))
        .filter((chart) => chart.lines.length > 0);
}

export function eventBands(events: ResourceEvent[], now: Date): ChartBand[] {
    return events.map((event) => ({ from: Date.parse(event.start), to: event.end ? Date.parse(event.end) : now.getTime(), level: event.level }));
}

function scaled(value: number | null, scale: number): number | null {
    return value === null ? null : Math.round(value * scale * 100) / 100;
}
