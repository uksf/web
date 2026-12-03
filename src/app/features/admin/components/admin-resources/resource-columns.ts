import { ArmaSample, GroupSample, ProcessSample, ResourceEvent } from '@app/features/admin/models/resources';
import { TableColumn, TableRow } from './resource-table.component';
import { ArmaRunView } from './resource-view';
import * as view from './resource-view';

const cpuHint = 'CPU cores in use. 1.00 is one full core. Below it: the share of the whole host.';
const memoryHint = 'Resident memory. Below it: the share of host RAM.';

type Level = (target: string) => string;

export interface HostShape {
    cpus: number;
    memTotalMiB: number;
}

function cpuColumn<T>(host: HostShape, cpu: (row: T) => number | null): TableColumn<T> {
    return {
        id: 'cpu',
        header: 'CPU',
        width: '13%',
        hint: cpuHint,
        text: (row) => view.coreCount(cpu(row)),
        sub: (row) => hostShare(cpu(row), host.cpus * 100),
        sort: cpu
    };
}

function memoryColumn<T>(host: HostShape, memory: (row: T) => number | null): TableColumn<T> {
    return {
        id: 'memory',
        header: 'Memory',
        width: '13%',
        hint: memoryHint,
        text: (row) => view.mib(memory(row)),
        sub: (row) => hostShare(memory(row), host.memTotalMiB),
        sort: memory
    };
}

function hostShare(part: number | null, whole: number): string {
    const value = view.share(part, whole);
    return value === null ? '' : `${value}% of host`;
}

export function armaColumns(host: HostShape): TableColumn<ArmaSample>[] {
    return [
        { id: 'name', header: 'Instance', width: '24%', strong: true, text: (arma) => arma.label, sort: (arma) => arma.label },
        { id: 'load', header: 'Server load', width: '12%', hint: view.serverLoadNote, text: (arma) => view.percent(arma.mainThread), sort: (arma) => arma.mainThread },
        {
            id: 'other',
            header: 'Busiest other thread',
            width: '18%',
            text: (arma) => view.percent(arma.busiestOther),
            sub: (arma) => arma.busiestOtherName ?? '',
            sort: (arma) => arma.busiestOther
        },
        cpuColumn(host, (arma) => arma.cpu),
        memoryColumn(host, (arma) => arma.rssMiB),
        { id: 'players', header: 'Players', width: '9%', text: (arma) => (arma.players === null ? '' : String(arma.players)), sort: (arma) => arma.players },
        { id: 'pid', header: 'PID', width: '9%', text: (arma) => String(arma.pid), sort: (arma) => arma.pid }
    ];
}

export function armaRows(run: ArmaRunView, level: Level): TableRow<ArmaSample>[] {
    const row = (arma: ArmaSample): TableRow<ArmaSample> => ({ key: arma.series, data: arma, level: level(arma.series) });
    return run.servers.flatMap((group) => (group.server ? [{ ...row(group.server), children: group.clients.map(row) }] : group.clients.map(row)));
}

export function groupColumns(host: HostShape): TableColumn<GroupSample>[] {
    return [
        { id: 'name', header: 'Name', width: '26%', strong: true, text: (group) => group.name + (group.stopped ? ' (stopped)' : ''), sort: (group) => group.name },
        {
            ...cpuColumn<GroupSample>(host, (group) => group.cpu),
            sub: (group) =>
                group.vcpuAllocated ? `${view.share(group.cpu, group.vcpuAllocated * 100) ?? '–'}% of ${group.vcpuAllocated} vCPU` : hostShare(group.cpu, host.cpus * 100),
            width: '16%'
        },
        {
            ...memoryColumn<GroupSample>(host, (group) => group.memMiB),
            sub: (group) => (group.memAllocatedMiB ? `of ${view.mib(group.memAllocatedMiB)}` : hostShare(group.memMiB, host.memTotalMiB)),
            width: '16%'
        },
        { id: 'read', header: 'Disk read', width: '14%', text: (group) => view.rate(group.readKiBs), sort: (group) => group.readKiBs },
        { id: 'write', header: 'Disk write', width: '14%', text: (group) => view.rate(group.writeKiBs), sort: (group) => group.writeKiBs },
        { id: 'tasks', header: 'Tasks', width: '12%', text: (group) => (group.tasks === null ? '–' : String(group.tasks)), sort: (group) => group.tasks }
    ];
}

export function groupRows(groups: GroupSample[], level: Level): TableRow<GroupSample>[] {
    return groups.map((group) => ({ key: group.name, data: group, level: level(group.name), muted: group.stopped }));
}

export function processColumns(host: HostShape): TableColumn<ProcessSample>[] {
    return [
        { id: 'name', header: 'Process', width: '24%', strong: true, text: (process) => process.name, sort: (process) => process.name },
        { id: 'group', header: 'Group', width: '16%', text: (process) => process.group, sort: (process) => process.group },
        cpuColumn(host, (process) => process.cpu),
        memoryColumn(host, (process) => process.rssMiB),
        { id: 'state', header: 'State', width: '20%', text: (process) => process.state + (process.blocked ? ` · ${process.blocked}` : ''), sort: (process) => process.state },
        { id: 'pid', header: 'PID', width: '12%', text: (process) => String(process.pid), sort: (process) => process.pid }
    ];
}

export function processRows(processes: ProcessSample[], level: Level): TableRow<ProcessSample>[] {
    return processes.map((process) => ({ key: String(process.pid), data: process, level: level(String(process.pid)) }));
}

export function eventColumns(duration: (event: ResourceEvent) => string): TableColumn<ResourceEvent>[] {
    return [
        { id: 'start', header: 'Start', width: '15%', text: (event) => view.ukTime(event.start), sort: (event) => Date.parse(event.start) },
        { id: 'duration', header: 'Duration', width: '11%', text: duration, sort: (event) => (event.end ? Date.parse(event.end) : Date.now()) - Date.parse(event.start) },
        { id: 'rule', header: 'Alert', width: '18%', text: (event) => view.ruleName(event.rule), sort: (event) => view.ruleName(event.rule) },
        { id: 'target', header: 'Target', width: '18%', strong: true, text: (event) => event.label, sort: (event) => event.label },
        { id: 'peak', header: 'Peak', width: '10%', text: (event) => (event.peak === null ? '–' : String(event.peak)), sort: (event) => event.peak },
        { id: 'detail', header: 'Detail', width: '26%', text: (event) => event.detail ?? '' }
    ];
}

export function eventRows(events: ResourceEvent[]): TableRow<ResourceEvent>[] {
    return events.map((event) => ({ key: event.id, data: event, level: event.level }));
}
