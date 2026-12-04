import type { Meta, StoryObj } from '@storybook/angular';
import { moduleMetadata } from '@storybook/angular';
import { MAT_DATE_LOCALE, provideNativeDateAdapter } from '@angular/material/core';
import { of, Subject } from 'rxjs';
import { AdminResourcesComponent } from './admin-resources.component';
import { ResourcesHubService, ResourcesService } from '../../services/resources.service';
import { ArmaSample, ResourceEvent, ResourceHistory, ResourceRun, ResourceSample } from '../../models/resources';

const end = Date.parse('2026-12-05T21:30:00Z');

function wave(index: number, base: number, swing: number): number {
    return Math.round(base + swing * Math.sin(index / 25) + (swing / 3) * Math.sin(index / 3));
}

function arma(series: string, label: string, run: string, role: 'server' | 'hc', index: number, main: number): ArmaSample {
    return {
        series,
        label,
        run,
        role,
        managed: run === 'op',
        pid: 4000 + label.length,
        started: '2026-12-05T19:02:00Z',
        cpu: Math.round(main * 1.4),
        rssMiB: role === 'server' ? 9200 : 4100,
        mainThread: main,
        busiestOther: Math.round(main / 4),
        busiestOtherName: 'Job#1',
        players: role === 'server' && run === 'op' ? 34 : null,
        state: 'running'
    };
}

function sample(index: number): ResourceSample {
    const main = Math.min(100, wave(index, 78, 18));
    return {
        at: new Date(end - (449 - index) * 2000).toISOString(),
        interval: 2,
        host: {
            cpus: 32,
            cpu: wave(index, 1450, 400),
            coreMhz: Array.from({ length: 32 }, (_, core) => 3000 + ((index + core * 13) % 28) * 100),
            cores: Array.from({ length: 32 }, (_, core) => Math.max(0, Math.min(100, wave(index + core * 7, 45, 40)))),
            memTotalMiB: 128302,
            memAvailableMiB: wave(index, 61000, 2000),
            swapTotalMiB: 8191,
            swapUsedMiB: 312,
            psiCpu: wave(index, 600, 400),
            psiMemory: 0,
            psiIo: 12,
            tctl: 885,
            disks: [
                { mount: '/', totalMiB: 860000, freeMiB: 612000, readKiBs: wave(index, 300, 200), writeKiBs: wave(index, 2400, 1200), temp: 338 },
                { mount: '/data', totalMiB: 900000, freeMiB: 98000, readKiBs: 0, writeKiBs: wave(index, 800, 600), temp: 361 }
            ],
            nets: [
                { name: 'enp6s0', rxKiBs: wave(index, 2200, 600), txKiBs: wave(index, 5100, 1500) },
                { name: 'tailscale0', rxKiBs: 4, txKiBs: 9 }
            ]
        },
        groups: [
            { name: 'mongod', kind: 'service', cpu: 35, memMiB: 5400, readKiBs: 0, writeKiBs: 900, tasks: 61, vcpuAllocated: null, memAllocatedMiB: null, stopped: false },
            { name: 'uksf-api@prod', kind: 'service', cpu: 22, memMiB: 780, readKiBs: 0, writeKiBs: 10, tasks: 48, vcpuAllocated: null, memAllocatedMiB: null, stopped: false },
            { name: 'arc', kind: 'vm', cpu: 120, memMiB: 15800, readKiBs: 20, writeKiBs: 300, tasks: 14, vcpuAllocated: 8, memAllocatedMiB: 16384, stopped: false },
            { name: 'uksf-games', kind: 'vm', cpu: null, memMiB: null, readKiBs: null, writeKiBs: null, tasks: null, vcpuAllocated: null, memAllocatedMiB: null, stopped: true },
            { name: 'other', kind: 'other', cpu: 180, memMiB: 2100, readKiBs: null, writeKiBs: null, tasks: null, vcpuAllocated: null, memAllocatedMiB: null, stopped: false }
        ],
        arma: [
            arma('gs:main', 'Main', 'op', 'server', index, main),
            arma('gs:main:hc1', 'Main HC 1', 'op', 'hc', index, 40),
            arma('gs:main:hc2', 'Main HC 2', 'op', 'hc', index, 35),
            arma('gs:training', 'Training', 'op', 'server', index, 22),
            arma('/srv/rigs/altisops:Main', 'Main', '/srv/rigs/altisops', 'server', index, 64)
        ],
        processes: [
            { pid: 5100, name: 'burn', cpu: 140, rssMiB: 12, state: 'R', blocked: null, group: 'other' },
            { pid: 812, name: 'mongod', cpu: 35, rssMiB: 5400, state: 'S', blocked: null, group: 'mongod' },
            { pid: 2201, name: 'rsync', cpu: 4, rssMiB: 30, state: 'D', blocked: 'rsync', group: 'user.slice' }
        ],
        collectorMs: 31,
        alerts: [
            { rule: 'arma-main-thread', target: 'gs:main', level: 'red', detail: '' },
            { rule: 'process-cpu', target: '5100', level: 'amber', detail: '' },
            { rule: 'disk-free', target: '/data', level: 'amber', detail: '' }
        ]
    };
}

const samples = Array.from({ length: 450 }, (_, index) => sample(index));

const runs: ResourceRun[] = [
    { id: 'r1', kind: 'op', runKey: 'op', label: 'Op Sat 05 Dec 19:02: Main, Training', start: '2026-12-05T19:02:00Z', end: null, instances: ['Main', 'Training'] },
    {
        id: 'r2',
        kind: 'untracked',
        runKey: '/srv/rigs/altisops',
        label: 'untracked Arma: altisops: Main',
        start: '2026-12-05T18:40:00Z',
        end: '2026-12-05T20:10:00Z',
        instances: ['Main']
    }
];

const events: ResourceEvent[] = [
    {
        id: 'e1',
        rule: 'arma-main-thread',
        target: 'gs:main',
        label: 'Main',
        level: 'red',
        start: new Date(end - 600000).toISOString(),
        end: new Date(end - 480000).toISOString(),
        peak: 100,
        detail: '',
        lastSeen: ''
    },
    { id: 'e2', rule: 'host-cpu', target: 'host', label: 'Host CPU', level: 'amber', start: new Date(end - 300000).toISOString(), end: null, peak: 88, detail: '', lastSeen: '' }
];

const history: ResourceHistory = {
    times: samples.map((item) => Date.parse(item.at)),
    downsampled: false,
    series: {
        'host.cpu': { label: 'Host CPU', unit: '%', avg: [], min: [], max: [] },
        'arma.gs:main.main': { label: 'Main main thread', unit: '%', avg: [], min: [], max: [] },
        'arma.gs:main.players': { label: 'Main players', unit: 'players', avg: [], min: [], max: [] },
        'host.memory': { label: 'Memory used', unit: 'MiB', avg: [], min: [], max: [] },
        'net.enp6s0.tx': { label: 'enp6s0 out', unit: 'KiB/s', avg: [], min: [], max: [] }
    }
};
for (const item of samples) {
    const values: Record<string, number | null> = {
        'host.cpu': Math.round((item.host.cpu ?? 0) / 32),
        'arma.gs:main.main': item.arma[0].mainThread,
        'arma.gs:main.players': 34,
        'host.memory': item.host.memTotalMiB - item.host.memAvailableMiB,
        'net.enp6s0.tx': item.host.nets[0].txKiBs
    };
    for (const [key, value] of Object.entries(values)) {
        history.series[key].avg.push(value);
        history.series[key].min.push(value);
        history.series[key].max.push(value);
    }
}

const resourcesService = {
    getLive: () => of({ supported: true, storing: true, samples, latest: samples[samples.length - 1] }),
    getRuns: () => of(runs),
    getHistory: () => of(history),
    getEvents: () => of(events),
    getSample: () => of(samples[samples.length - 1])
};

const hub = { connect: () => undefined, disconnect: () => undefined, on: () => undefined, off: () => undefined, reconnected$: new Subject<void>() };

const meta: Meta<AdminResourcesComponent> = {
    title: 'Admin/Resources',
    component: AdminResourcesComponent,
    decorators: [
        moduleMetadata({
            providers: [
                { provide: ResourcesService, useValue: resourcesService },
                { provide: ResourcesHubService, useValue: hub },
                provideNativeDateAdapter(),
                { provide: MAT_DATE_LOCALE, useValue: 'en-GB' }
            ]
        })
    ]
};
export default meta;
type Story = StoryObj<AdminResourcesComponent>;

export const Live: Story = {};
