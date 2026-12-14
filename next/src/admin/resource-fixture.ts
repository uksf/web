export type Instance = { name: string; kind: string; load: number; fps: number; ai: number; thread: [string, string]; cores: string; memory: string; players?: number; red?: boolean };

export const ranges = ['Live', 'Last 1 h', 'Last 4 h', 'Last 12 h', 'Last 1 d'] as const;
export type Range = typeof ranges[number];

export const recordedRuns = ['Op · 12 Dec, 18:52', 'Op · 5 Dec, 18:58', 'Op · 28 Nov, 18:45'] as const;

export const instances: Instance[] = [
    { name: 'Main', kind: 'server', load: 78, fps: 41, ai: 182, thread: ['52%', 'Sim'], cores: '3.21', memory: '9.8 GiB', players: 34 },
    { name: 'Jarvis', kind: 'headless client', load: 100, fps: 24, ai: 158, thread: ['18%', 'Net'], cores: '1.84', memory: '5.1 GiB', red: true },
    { name: 'Friday', kind: 'headless client', load: 46, fps: 47, ai: 96, thread: ['21%', 'Net'], cores: '1.12', memory: '4.6 GiB' },
];

export const alerts: [string, string][] = [['red', 'Arma server overloaded · Jarvis · 3 min'], ['amber', 'Process memory growing · Main · +3.9 GiB in 30 min']];

export const updatedAt = '20:14:56';

export type Tile = { label: string; value: string; note: string; color: string; lines: [string, string][]; phone: [string, string, string] };

export const tiles: Tile[] = [
    { label: 'CPU', value: '41%', note: '13.1 of 32 threads', color: '#4f86c6', lines: [['Temperature', '71.4 °C'], ['Pressure', '0.18']], phone: ['CPU', '41%', '13.1 of 32 threads · 71.4 °C'] },
    { label: 'Memory', value: '61.8 GiB', note: 'of 125.4 GiB', color: '#4f86c6', lines: [['Swap', '0 of 8.0 GiB'], ['Pressure', '0.00']], phone: ['Memory', '61.8 GiB', 'of 125.4 GiB · swap 0'] },
    { label: 'Disks', value: '371.5 GiB', note: 'free on /data', color: '#6cbf84', lines: [['/', '412.3 GiB free'], ['Write', '4.4 MiB/s']], phone: ['Disk /data', '371.5 GiB', 'free · write 1.8 MiB/s'] },
    { label: 'Network', value: '6.8 MiB/s', note: 'out', color: '#5fc4c4', lines: [['In', '2.5 MiB/s'], ['tailscale0', '296 KiB/s']], phone: ['Network', '6.8 MiB/s', 'out · in 2.5 MiB/s'] },
];

export type Service = [name: string, cores: string, coresNote: string, memory: string, memoryNote: string, read: string, write: string, tasks: number];

export const services: Service[] = [
    ['uksf-games (VM)', '2.48 cores', '31% of 8 vCPU', '15.2 GiB', '16.0 GiB allocated', '412 KiB/s', '1.8 MiB/s', 61],
    ['mongod', '1.42 cores', '4.4% of host', '6.2 GiB', '4.9% of host', '96 KiB/s', '2.4 MiB/s', 84],
    ['arc (VM)', '0.74 cores', '9% of 8 vCPU', '22.6 GiB', '24.0 GiB allocated', '0 KiB/s', '210 KiB/s', 43],
    ['user.slice', '0.28 cores', '0.9% of host', '2.7 GiB', '2.1% of host', '0 KiB/s', '12 KiB/s', 51],
    ['uksf-api@prod', '0.21 cores', '0.7% of host', '1.1 GiB', '0.9% of host', '0 KiB/s', '64 KiB/s', 85],
    ['ocap', '0.11 cores', '0.3% of host', '312 MiB', '0.2% of host', '0 KiB/s', '118 KiB/s', 18],
    ['clacksd', '0.06 cores', '0.2% of host', '221 MiB', '0.2% of host', '0 KiB/s', '4 KiB/s', 83],
    ['teamspeak', '0.05 cores', '0.2% of host', '61 MiB', '0.0% of host', '0 KiB/s', '2 KiB/s', 22],
    ['uksf-api@dev', '0.03 cores', '0.1% of host', '424 MiB', '0.3% of host', '0 KiB/s', '0 KiB/s', 69],
    ['caddy', '0.02 cores', '0.1% of host', '48 MiB', '0.0% of host', '0 KiB/s', '0 KiB/s', 51],
    ['libvirtd', '0.01 cores', '0.0% of host', '23 MiB', '0.0% of host', '0 KiB/s', '0 KiB/s', 28],
];

export const processCount = 15;

export type ProcessRow = [name: string, group: string, cores: string, memory: string, pid: number];

export const topProcesses: ProcessRow[] = [
    ['rvMain', 'arma', '3.21 cores', '9.8 GiB', 991060],
    ['qemu-system-x86', 'uksf-games', '2.41 cores', '15.2 GiB', 538926],
    ['rvMain', 'arma', '1.84 cores', '5.1 GiB', 991155],
    ['mongod', 'mongod', '1.42 cores', '6.2 GiB', 4120],
    ['rvMain', 'arma', '1.12 cores', '4.6 GiB', 991203],
];

export const hoverSample = { index: 52, time: '20:08:40', readings: [['69%', '99%', '46%'], ['39', '39', '48'], ['164', '162', '99'], ['33%'], ['61.6', '0'], ['6.5', '2.1']] };

export type OpSummary = [date: string, name: string, length: string, players: number, load: string, above: string, fps: number, red: number, amber: number];

export const opSummaries: OpSummary[] = [
    ['12 Dec', 'Iron Wake 2', '4 h 08 min', 34, '68%', '9 min', 14, 2, 4],
    ['5 Dec', 'Iron Wake 1', '3 h 52 min', 31, '61%', '2 min', 31, 0, 3],
    ['28 Nov', 'Kestrel Ridge 4', '4 h 15 min', 36, '72%', '14 min', 11, 3, 2],
    ['21 Nov', 'Kestrel Ridge 3', '3 h 40 min', 29, '58%', '0 min', 38, 0, 1],
    ['14 Nov', 'Kestrel Ridge 2', '3 h 58 min', 33, '63%', '4 min', 27, 1, 2],
    ['7 Nov', 'Kestrel Ridge 1', '4 h 02 min', 32, '60%', '1 min', 33, 0, 2],
];

export const opComparison: [string, string, string, boolean][] = [
    ['Peak players', '34', 'Last 5 ops: 32 on average', false],
    ['Server load, average', '68%', '7 points above the last 5 ops', true],
    ['Time above 90% load', '9 min', '4 min on average before', true],
    ['Lowest server FPS', '14', 'Jarvis at 20:41', false],
];

export const op = {
    run: 'Op · 12 Dec, 18:52', window: '12 Dec, 18:30 – 12 Dec, 23:00', span: '12 Dec, 18:30 – 23:00', red: 2, amber: 4,
    lifecycle: [[3.7, 'Main started'], [11.9, 'Iron Wake 2 started'], [76.3, 'Jarvis restarted'], [89.6, 'Mission ended'], [99.3, 'Main stopped']] as [number, string][],
    events: [
        ['qemu-system-x86 (538926)', 'Process blocked on disk', 'amber', '88.9', '0.7'],
        ['Main', 'Arma server overloaded', 'red', '74.8', '1.5'],
        ['CPU pressure', 'CPU pressure', 'amber', '47.4', '2.2'],
        ['Jarvis', 'Arma server overloaded', 'red', '47.4', '2.2'],
        ['rvMain (991060)', 'Process memory growing', 'amber', '25.9', '55.6'],
        ['VM arc', 'VM CPU high', 'amber', '15.6', '3.0'],
    ] as [string, string, string, string, string][],
    selectedEvent: 3,
    hours: ['18:30', '19:00', '20:00', '21:00', '22:00', '23:00'],
    moment: '12 Dec, 20:41:10',
    instances: [['Jarvis', '100%', '14', '241', '1.98 cores', '', true], ['Main', '81%', '39', '276', '3.42 cores', '34', false], ['Friday', '47%', '46', '92', '1.08 cores', '', false]] as [string, string, string, string, string, string, boolean][],
    processes: [
        ['rvMain', 'arma', '1.98 cores', '6.2% of host', '5.3 GiB', '4.2% of host', 'running', 991155],
        ['rvMain', 'arma', '3.42 cores', '10.7% of host', '8.9 GiB', '7.1% of host', 'running', 991060],
        ['qemu-system-x86', 'uksf-games', '2.52 cores', '7.9% of host', '15.2 GiB', '12.1% of host', 'running', 538926],
        ['mongod', 'mongod', '1.61 cores', '5.0% of host', '6.1 GiB', '4.9% of host', 'sleeping', 4120],
        ['rvMain', 'arma', '1.08 cores', '3.4% of host', '4.5 GiB', '3.6% of host', 'running', 991203],
    ] as [string, string, string, string, string, string, string, number][],
};
