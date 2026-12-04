import { describe, expect, it } from 'vitest';
import { ArmaSample, ResourceEvent, ResourceHistory, ResourceSample } from '@app/features/admin/models/resources';
import { alertLevel, alertTarget, appendLive, armaRuns, clock, ghz, hostCpuPercent, peakText, liveCharts, tile, ukTime, mib, rate } from './resource-view';
import { historyCharts } from './history-view';

function arma(series: string, label: string, run: string, role: 'server' | 'hc', mainThread: number | null = 50): ArmaSample {
    return {
        series,
        label,
        run,
        role,
        managed: run === 'op',
        pid: 1,
        started: '2026-12-03T19:00:00Z',
        cpu: 100,
        rssMiB: 1000,
        mainThread,
        busiestOther: null,
        busiestOtherName: null,
        players: null,
        state: 'running'
    };
}

function sample(at: string, cpu: number, instances: ArmaSample[] = []): ResourceSample {
    return {
        at,
        interval: 2,
        host: {
            cpus: 32,
            cpu,
            cores: [],
            memTotalMiB: 4096,
            memAvailableMiB: 1024,
            swapTotalMiB: 0,
            swapUsedMiB: 512,
            psiCpu: null,
            psiMemory: null,
            psiIo: null,
            tctl: null,
            disks: [],
            nets: []
        },
        groups: [],
        arma: instances,
        processes: [],
        collectorMs: null,
        alerts: []
    };
}

describe('resource view', () => {
    it('reports host CPU as centicores over online CPUs', () => {
        expect(hostCpuPercent(sample('2026-12-03T20:00:00Z', 3200).host)).toBe(100);
        expect(hostCpuPercent(sample('2026-12-03T20:00:00Z', 1600).host)).toBe(50);
    });

    it('formats sizes, rates and missing values', () => {
        expect(mib(512)).toBe('512 MiB');
        expect(mib(2048)).toBe('2.0 GiB');
        expect(rate(3072)).toBe('3.0 MiB/s');
        expect(tile(mib(null))).toBe('not available');
    });

    it('shows each thread clock in GHz to one decimal place', () => {
        expect(clock(5431)).toBe('5.4');
        expect(ghz(5431)).toBe('5.4 GHz');
        expect(ghz(null)).toBe('–');
        expect(clock(undefined)).toBe('–');
    });

    it('formats an event peak in the unit of its rule', () => {
        expect(peakText('psi-cpu', 3186)).toBe('31.86');
        expect(peakText('vm-cpu', 123)).toBe('123% of vCPUs');
        expect(peakText('arma-main-thread', 99)).toBe('99% of a core');
        expect(peakText('rss-growth', 3768)).toBe('+3.7 GiB');
        expect(peakText('process-cpu', 250)).toBe('2.50 cores');
        expect(peakText('tctl', 912)).toBe('91.2 °C');
        expect(peakText('disk-free', 4)).toBe('4% free');
        expect(peakText('disk-sleep', null)).toBe('–');
        expect(peakText('new-rule', 7)).toBe('7');
    });

    it('shows times in UK time', () => {
        expect(ukTime('2026-07-01T12:00:05Z')).toContain('13:00:05');
        expect(ukTime('2026-12-01T12:00:05Z')).toContain('12:00:05');
    });

    it('picks the worst alert for a target', () => {
        const alerts = [
            { rule: 'host-cpu', target: 'host', level: 'amber' as const, detail: '' },
            { rule: 'psi-memory', target: 'host', level: 'red' as const, detail: '' },
            { rule: 'disk-free', target: '/data', level: 'amber' as const, detail: '' }
        ];

        expect(alertLevel(alerts, 'host')).toBe('red');
        expect(alertLevel(alerts, '/data')).toBe('amber');
        expect(alertLevel(alerts, '/')).toBeNull();
    });

    it('names alert targets by Arma label or process name', () => {
        const current = sample('2026-12-03T20:00:00Z', 0, [arma('gs:a', 'Alpha', 'op', 'server')]);
        current.processes = [{ pid: 51, name: 'burn', cpu: 140, rssMiB: 1, state: 'R', blocked: null, group: 'other' }];
        const alert = (target: string) => ({ rule: 'r', target, level: 'amber' as const, detail: '' });

        expect([alertTarget(current, alert('gs:a')), alertTarget(current, alert('51')), alertTarget(current, alert('/data'))]).toEqual([
            'Alpha',
            'burn (51)',
            '/data'
        ]);
    });

    it('groups managed servers with their headless clients first, then untracked runs', () => {
        const runs = armaRuns([
            arma('/srv/rigs/altisops/profiles:jarvis', 'jarvis', '/srv/rigs/altisops/profiles', 'hc'),
            arma('gs:b:hc1', 'Beta HC 1', 'op', 'hc'),
            arma('/srv/rigs/altisops/profiles:Main', 'Main', '/srv/rigs/altisops/profiles', 'server'),
            arma('gs:b', 'Beta', 'op', 'server'),
            arma('gs:a', 'Alpha', 'op', 'server')
        ]);

        expect(runs.map((run) => run.title)).toEqual(['Managed servers', 'Untracked Arma: altisops']);
        expect(runs[0].servers.map((group) => [group.server?.label, group.clients.map((client) => client.label)])).toEqual([
            ['Alpha', []],
            ['Beta', ['Beta HC 1']]
        ]);
        expect(runs[1].servers.map((group) => [group.server?.label ?? null, group.clients.map((client) => client.label)])).toEqual([
            ['Main', ['jarvis']]
        ]);
    });

    it('leaves headless clients ungrouped when a run has several servers', () => {
        const runs = armaRuns([
            arma('/r:Friday', 'Friday', '/r', 'hc'),
            arma('/r:Main', 'Main', '/r', 'server'),
            arma('/r:Other', 'Other', '/r', 'server')
        ]);

        expect(runs[0].servers.map((group) => [group.server?.label ?? null, group.clients.map((client) => client.label)])).toEqual([
            ['Main', []],
            ['Other', []],
            [null, ['Friday']]
        ]);
    });

    it('keeps 15 minutes of live samples and replaces a repeated timestamp', () => {
        const old = sample('2026-12-03T19:44:59Z', 0);
        const kept = sample('2026-12-03T19:45:01Z', 0);
        const latest = sample('2026-12-03T20:00:00Z', 100);

        const result = appendLive([old, kept, sample('2026-12-03T20:00:00Z', 1)], latest);

        expect(result).toEqual([kept, latest]);
    });

    it('builds live charts with one main-thread line per Arma series and gaps where it was absent', () => {
        const charts = liveCharts([
            sample('2026-12-03T20:00:00Z', 1600, [arma('gs:a', 'Alpha', 'op', 'server', 95)]),
            sample('2026-12-03T20:00:02Z', 3200)
        ]);

        expect(charts.find((chart) => chart.title === 'Host CPU')?.lines[0].values).toEqual([50, 100]);
        expect(charts.map((chart) => chart.title)).toEqual(['Host CPU', 'Memory used (GiB)', 'Arma server load']);
        expect(charts.find((chart) => chart.title === 'Arma server load')?.lines).toEqual([{ label: 'Alpha', values: [95, null] }]);
        expect(charts.find((chart) => chart.title === 'Memory used (GiB)')?.lines.map((line) => line.values)).toEqual([
            [3, 3],
            [0.5, 0.5]
        ]);
    });
});

describe('history view', () => {
    const history: ResourceHistory = {
        times: [0, 2000],
        downsampled: false,
        series: {
            'host.cpu': { label: 'Host CPU', unit: '%', avg: [10, 20], min: [10, 20], max: [10, 20] },
            'arma.gs:a.main': { label: 'Alpha main thread', unit: '%', avg: [50, 60], min: [40, 50], max: [95, 99] },
            'net.enp6s0.rx': { label: 'enp6s0 in', unit: 'KiB/s', avg: [2048, null], min: [2048, null], max: [2048, null] }
        }
    };

    it('scales units, uses the busiest bucket for the main thread and drops empty charts', () => {
        const charts = historyCharts(history, [], new Date(0));

        expect(charts.map((chart) => chart.title)).toEqual(['Host CPU', 'Arma server load (peak)', 'Network (MiB/s)']);
        expect(charts[1].lines[0].values).toEqual([95, 99]);
        expect(charts[2].lines[0].values).toEqual([2, null]);
    });

    it('draws each event as a band on the charts for its rule, open events up to now', () => {
        const event: ResourceEvent = {
            id: 'e',
            rule: 'arma-main-thread',
            target: 'gs:a',
            label: 'Alpha',
            level: 'red',
            start: '1970-01-01T00:00:01Z',
            end: null,
            peak: 99,
            detail: '',
            lastSeen: '1970-01-01T00:00:02Z'
        };

        const charts = historyCharts(history, [event], new Date(5000));

        expect(charts[0].bands).toEqual([]);
        expect(charts[1].bands).toEqual([{ from: 1000, to: 5000, level: 'red' }]);
    });
});
