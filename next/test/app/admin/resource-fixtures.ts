import { services, topProcesses } from '../../../src/admin/resource-fixture';

const latestAt = Date.parse('2026-12-12T20:14:56Z');
const wave = (index: number, base: number, swing: number, period = 37) => Math.round(base + Math.sin(index / period * Math.PI * 2) * swing);
const cores = [62, 71, 18, 22, 95, 34, 28, 41, 100, 12, 9, 33, 47, 52, 28, 19, 58, 77, 24, 31, 15, 8, 66, 39, 21, 44, 87, 29, 13, 36, 49, 25];
const mhz = [4900, 5100, 3800, 3900, 5400, 4200, 4000, 4500, 5600, 3600, 3400, 4100, 4600, 4700, 4000, 3800, 4800, 5100, 3900, 4100, 3700, 3400, 4900, 4300, 3900, 4400, 5300, 4000, 3600, 4200, 4500, 3900];
const parseMib = (text: string) => text.endsWith('GiB') ? Math.round(parseFloat(text) * 1024) : parseFloat(text);
const parseRate = (text: string) => text.endsWith('MiB/s') ? Math.round(parseFloat(text) * 1024) : parseFloat(text);

function arma(index: number, latest: boolean) {
    const instance = (series: string, label: string, role: 'server' | 'hc', pid: number, main: number, cpu: number, rss: number, other: number, name: string, players: number | null) => ({ series, label, run: 'op', managed: true, role, pid, started: '2026-12-12T18:56:00Z', cpu, rssMiB: rss, mainThread: main, busiestOther: other, busiestOtherName: name, players, state: 'running' });
    return [
        instance('gs:srv-main', 'Main', 'server', 991060, latest ? 78 : wave(index, 70, 12), 321, 10035, 52, 'Sim', 34),
        instance('gs:srv-main:hc1', 'Jarvis', 'hc', 991155, latest ? 100 : wave(index, 85, 15, 23), 184, 5222, 18, 'Net', null),
        instance('gs:srv-main:hc2', 'Friday', 'hc', 991203, latest ? 46 : wave(index, 45, 6), 112, 4710, 21, 'Net', null)
    ];
}

const groups = services.map(([name, cpu, cpuNote, memory, memoryNote, read, write, tasks]) => ({
    name: name.replace(' (VM)', ''), kind: name.endsWith('(VM)') ? 'vm' : 'service', cpu: Math.round(parseFloat(cpu) * 100), memMiB: parseMib(memory), readKiBs: parseRate(read), writeKiBs: parseRate(write), tasks,
    vcpuAllocated: cpuNote.includes('vCPU') ? 8 : null, memAllocatedMiB: memoryNote.includes('allocated') ? parseMib(memoryNote.replace(' allocated', '')) : null, stopped: false
}));

const processes = [...topProcesses.map(([name, group, cpu, memory, pid]) => ({ pid, name, cpu: Math.round(parseFloat(cpu) * 100), rssMiB: parseMib(memory), state: 'running', blocked: null, group })),
    { pid: 3311, name: 'node', cpu: 21, rssMiB: 412, state: 'sleeping', blocked: null, group: 'uksf-api@prod' }, { pid: 1201, name: 'caddy', cpu: 2, rssMiB: 48, state: 'sleeping', blocked: null, group: 'caddy' }];

export const liveAlerts = [{ rule: 'arma-main-thread', target: 'gs:srv-main:hc1', level: 'red' as const, detail: '3 min' }, { rule: 'rss-growth', target: 'gs:srv-main', level: 'amber' as const, detail: '+3.9 GiB in 30 min' }];

function sample(index: number, count: number) {
    const latest = index === count - 1;
    return {
        at: new Date(latestAt - (count - 1 - index) * 10000).toISOString(), interval: 2,
        host: {
            cpus: 32, cpu: latest ? 1310 : wave(index, 1250, 200), cores, coreMhz: mhz, memTotalMiB: 128410, memAvailableMiB: latest ? 65126 : wave(index, 65500, 600), swapTotalMiB: 8192, swapUsedMiB: 0,
            psiCpu: 18, psiMemory: 0, psiIo: 4, tctl: 714,
            disks: [{ mount: '/data', totalMiB: 1907729, freeMiB: 380416, readKiBs: 120, writeKiBs: latest ? 1843 : wave(index, 1800, 400), temp: 451 }, { mount: '/', totalMiB: 953869, freeMiB: 422195, readKiBs: 40, writeKiBs: 2662, temp: 438 }],
            nets: [{ name: 'enp6s0', rxKiBs: latest ? 2560 : wave(index, 2500, 400), txKiBs: latest ? 6667 : wave(index, 6600, 900) }, { name: 'tailscale0', rxKiBs: 120, txKiBs: 176 }]
        },
        groups, arma: arma(index, latest), processes, collectorMs: 41, alerts: latest ? liveAlerts : []
    };
}

const samples = Array.from({ length: 90 }, (_, index) => sample(index, 90));
export const runningServers = [{
    id: 'srv-main', name: 'Main', fps: 41, aiCount: 182, mission: 'Iron Wake 2', startedAt: '2026-12-12T18:52:00Z',
    headless: [{ name: 'Jarvis', fps: 24 }, { name: 'Friday', fps: 47 }]
}];
export const resourcesLive = { supported: true, storing: true, samples, latest: samples[samples.length - 1], servers: runningServers, serversSampleAt: samples[samples.length - 1].at };
export const nextSample = { ...sample(90, 91), at: new Date(latestAt + 10000).toISOString(), alerts: [] };
export const waitingLive = { supported: true, storing: true, samples: [], latest: null };
export const unsupportedLive = { supported: false, storing: false, samples: [], latest: null };
export const quietLive = { ...resourcesLive, latest: { ...resourcesLive.latest, alerts: [] } };

export const opStart = '2026-12-12T18:52:00Z';
export const opEnd = '2026-12-12T22:58:00Z';
export const resourceRuns = [
    { id: 'run-12', kind: 'op', runKey: 'op', label: 'Op', start: opStart, end: opEnd, instances: ['op:server', 'op:hc1', 'op:hc2'] },
    { id: 'run-05', kind: 'op', runKey: 'op', label: 'Op', start: '2026-12-05T18:58:00Z', end: '2026-12-05T22:40:00Z', instances: ['op:server'] },
    { id: 'run-tr', kind: 'untracked', runKey: '/srv/arma/training/Profiles', label: 'training', start: '2026-11-28T18:45:00Z', end: '2026-11-28T21:00:00Z', instances: [] }
];
export const runSummaries = [
    { runId: 'run-12', runEnd: opEnd, samples: 0, peakPlayers: null, avgHostCpuPercent: null, avgHostMemoryMiB: null, avgArmaCpuCentiCores: null, avgArmaMemoryMiB: null, partial: false, pending: true, mission: 'Iron Wake 2' },
    { runId: 'run-05', runEnd: '2026-12-05T22:40:00Z', samples: 1332, peakPlayers: 31, avgHostCpuPercent: 61, avgHostMemoryMiB: 52000, avgArmaCpuCentiCores: 342, avgArmaMemoryMiB: 9114, busyHostCpuSeconds: 540, redAlerts: 2, amberAlerts: 0, partial: false, pending: false, mission: 'Iron Wake 1' },
    { runId: 'run-tr', runEnd: '2026-11-28T21:00:00Z', samples: 810, peakPlayers: 12, avgHostCpuPercent: 48, avgHostMemoryMiB: 40000, avgArmaCpuCentiCores: 120, avgArmaMemoryMiB: 4300, partial: true, pending: false }
];

const historyTimes = Array.from({ length: 50 }, (_, index) => Date.parse(opStart) + index * 5 * 60000);
const series = (label: string, unit: string, values: (index: number) => number) => ({ label, unit, avg: historyTimes.map((_, index) => values(index)), min: historyTimes.map((_, index) => values(index) - 5), max: historyTimes.map((_, index) => values(index) + 5) });
export const resourceHistory = {
    times: historyTimes, downsampled: false,
    series: {
        'arma.op:server.main': series('Main', '%', index => wave(index, 70, 15, 13)), 'arma.op:hc1.main': series('Jarvis', '%', index => wave(index, 80, 18, 11)), 'arma.op:hc2.main': series('Friday', '%', index => wave(index, 45, 8)),
        'arma.op:server.players': series('Main', '', index => Math.min(40, index)), 'arma.op:server.cpu': series('Main', 'centicores', index => wave(index, 320, 40)),
        'host.cpu': series('Host CPU', '%', index => wave(index, 40, 8, 17)), 'host.memory': series('Memory', 'MiB', index => 60000 + index * 60), 'host.swap': series('Swap', 'MiB', () => 0),
        'group.uksf-games.cpu': series('uksf-games', 'centicores', index => wave(index, 240, 30)), 'group.arc.cpu': series('arc', 'centicores', () => 74),
        'psi.cpu': series('CPU', 'hundredths', index => wave(index, 20, 10)), 'disk./data.write': series('/data write', 'KiB/s', index => wave(index, 1800, 500)),
        'net.enp6s0.tx': series('enp6s0 out', 'KiB/s', index => wave(index, 6600, 900)), 'temp.tctl': series('CPU', 'tenths', index => wave(index, 700, 30))
    }
};
export const emptyHistory = { times: [], series: {}, downsampled: false };
export const resourceEvents = [
    { id: 'e1', rule: 'arma-main-thread', target: 'op:hc1', label: 'Jarvis', level: 'red', start: '2026-12-12T20:40:00Z', end: '2026-12-12T20:45:00Z', peak: 100, detail: '', lastSeen: '2026-12-12T20:45:00Z' },
    { id: 'e2', rule: 'rss-growth', target: '991060', label: 'rvMain (991060)', level: 'amber', start: '2026-12-12T19:40:00Z', end: '2026-12-12T22:00:00Z', peak: 3994, detail: '+3.9 GiB in 30 min', lastSeen: '2026-12-12T22:00:00Z' }
];
export const momentSample = { ...sample(0, 1), at: '2026-12-12T20:42:00Z', alerts: [{ rule: 'arma-main-thread', target: 'gs:srv-main:hc1', level: 'red', detail: '' }] };
