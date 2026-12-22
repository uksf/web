import { type ReactNode, useState } from 'react';
import { alertLevel, coreCount, mib, rate, share, type GroupSample, type ProcessSample, type ResourceSample } from './resource-model';

export type Column<T> = { name: string; width: string; text: (row: T) => ReactNode; sub?: (row: T) => string; sort?: (row: T) => number | string | null; strong?: boolean };

const hostShare = (part: number | null, whole: number) => { const value = share(part, whole); return value === null ? '' : `${value}% of host`; };

export function processColumns(sample: ResourceSample): Column<ProcessSample>[] {
    return [
        { name: 'Process', width: '24%', strong: true, text: row => row.name, sort: row => row.name },
        { name: 'Group', width: '16%', text: row => row.group, sort: row => row.group },
        { name: 'CPU', width: '13%', text: row => coreCount(row.cpu), sub: row => hostShare(row.cpu, sample.host.cpus * 100), sort: row => row.cpu },
        { name: 'Memory', width: '13%', text: row => mib(row.rssMiB), sub: row => hostShare(row.rssMiB, sample.host.memTotalMiB), sort: row => row.rssMiB },
        { name: 'State', width: '20%', text: row => row.state + (row.blocked ? ` · ${row.blocked}` : ''), sort: row => row.state },
        { name: 'PID', width: '12%', text: row => row.pid, sort: row => row.pid }
    ];
}

function groupColumns(sample: ResourceSample): Column<GroupSample>[] {
    return [
        { name: 'Name', width: '26%', strong: true, text: row => row.name + (row.kind === 'vm' ? ' (VM)' : '') + (row.stopped ? ' (stopped)' : ''), sort: row => row.name },
        { name: 'CPU', width: '16%', text: row => coreCount(row.cpu), sub: row => row.vcpuAllocated ? `${share(row.cpu, row.vcpuAllocated * 100) ?? '–'}% of ${row.vcpuAllocated} vCPU` : hostShare(row.cpu, sample.host.cpus * 100), sort: row => row.cpu },
        { name: 'Memory', width: '16%', text: row => mib(row.memMiB), sub: row => row.memAllocatedMiB ? `${mib(row.memAllocatedMiB)} allocated` : hostShare(row.memMiB, sample.host.memTotalMiB), sort: row => row.memMiB },
        { name: 'Disk read', width: '14%', text: row => rate(row.readKiBs), sort: row => row.readKiBs },
        { name: 'Disk write', width: '14%', text: row => rate(row.writeKiBs), sort: row => row.writeKiBs },
        { name: 'Tasks', width: '12%', text: row => row.tasks ?? '–', sort: row => row.tasks }
    ];
}

const compare = (left: number | string | null, right: number | string | null) => left === right ? 0 : left === null ? 1 : right === null ? -1 : left < right ? -1 : 1;

export function ResourceTable<T>({ columns, rows, rowKey, level, limit, initialSort = 'CPU' }: { columns: Column<T>[]; rows: T[]; rowKey: (row: T) => string; level?: (row: T) => string; limit?: number; initialSort?: string }) {
    const [sort, setSort] = useState<{ name: string; down: boolean }>({ name: initialSort, down: true });
    const by = columns.find(item => item.name === sort.name)?.sort;
    const sorted = by ? [...rows].sort((left, right) => compare(by(left), by(right)) * (sort.down ? -1 : 1)) : rows;
    return <table className="tb"><thead><tr>{columns.map(item => <th className={item.name === sort.name ? 's' : ''} style={{ width: item.width }} key={item.name} aria-sort={item.name === sort.name ? sort.down ? 'descending' : 'ascending' : undefined}>{item.sort ? <button type="button" onClick={() => setSort({ name: item.name, down: item.name === sort.name ? !sort.down : true })}>{item.name}{item.name === sort.name ? <i className="mi">{sort.down ? 'arrow_downward' : 'arrow_upward'}</i> : null}</button> : item.name}</th>)}</tr></thead>
        <tbody>{sorted.slice(0, limit).map(row => <tr className={level?.(row) ?? ''} key={rowKey(row)}>{columns.map(item => <td className={item.strong ? 'b' : ''} key={item.name}>{item.text(row)}{item.sub?.(row) ? <small>{item.sub(row)}</small> : null}</td>)}</tr>)}</tbody></table>;
}

export function UsageTables({ sample, phone }: { sample: ResourceSample; phone: boolean }) {
    const [tab, setTab] = useState<'services' | 'processes'>('services');
    const processes = sample.processes.filter(process => process.group !== 'arma');
    const level = (target: string) => alertLevel(sample.alerts, target) ?? '';
    const tabs = <nav className="st3"><button type="button" className={tab === 'services' ? 'on' : ''} aria-pressed={tab === 'services'} onClick={() => setTab('services')}>{phone ? 'Services' : 'Services and VMs'}<small>{sample.groups.length}</small></button><button type="button" className={tab === 'processes' ? 'on' : ''} aria-pressed={tab === 'processes'} onClick={() => setTab('processes')}>Top processes<small>{Math.min(15, processes.length)}</small></button></nav>;
    if (phone) {
        const items = tab === 'services'
            ? [...sample.groups].sort((left, right) => (right.cpu ?? 0) - (left.cpu ?? 0)).map(group => ({ key: group.name, name: group.name, right: coreCount(group.cpu), note: `${group.kind} · ${mib(group.memMiB)}` }))
            : [...processes].sort((left, right) => (right.cpu ?? 0) - (left.cpu ?? 0)).slice(0, 15).map(process => ({ key: String(process.pid), name: process.name, right: coreCount(process.cpu), note: `${process.group} · ${mib(process.rssMiB)} · PID ${process.pid}` }));
        return <div className="pn list-flush" style={{ padding: 0 }}>{tabs}{items.map(item => <div className="lrow s56 stack pli" key={item.key}><div className="t"><b>{item.name}</b><span className="f" /><span>{item.right}</span></div><small>{item.note}</small></div>)}</div>;
    }
    return <div className="pn tp">{tabs}{tab === 'services'
        ? <ResourceTable columns={groupColumns(sample)} rows={sample.groups} rowKey={row => row.name} level={row => level(row.name)} />
        : <ResourceTable columns={processColumns(sample)} rows={processes} rowKey={row => String(row.pid)} level={row => level(String(row.pid))} limit={15} />}</div>;
}
