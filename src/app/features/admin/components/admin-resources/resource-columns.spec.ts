import { describe, expect, it } from 'vitest';
import { GroupSample, ProcessSample } from '@app/features/admin/models/resources';
import { runElement, withTime } from './admin-resources.component';
import { groupColumns, processColumns } from './resource-columns';
import { sortRows, TableRow } from './resource-table.component';

const host = { cpus: 32, memTotalMiB: 128 * 1024 };

function process(pid: number, cpu: number | null, rssMiB: number): ProcessSample {
    return { pid, name: `p${pid}`, cpu, rssMiB, state: 'S', blocked: null, group: 'other' };
}

function rows(processes: ProcessSample[]): TableRow<ProcessSample>[] {
    return processes.map((item) => ({ key: String(item.pid), data: item }));
}

describe('resource tables', () => {
    it('shows process CPU as cores in use with the host share below', () => {
        const cpu = processColumns(host).find((column) => column.id === 'cpu');

        expect(cpu.text(process(1, 250, 10))).toBe('2.50 cores');
        expect(cpu.text(process(1, 100, 10))).toBe('1.00 core');
        expect(cpu.text(process(1, 1240, 10))).toBe('12.4 cores');
        expect(cpu.sub(process(1, 250, 10))).toBe('7.8% of host');
    });

    it('shows VM CPU against its allocated vCPUs and memory against its allocation', () => {
        const vm: GroupSample = { name: 'arc', kind: 'vm', cpu: 400, memMiB: 8192, readKiBs: 0, writeKiBs: 0, tasks: 3, vcpuAllocated: 8, memAllocatedMiB: 16384, stopped: false };
        const columns = groupColumns(host);

        expect(columns.find((column) => column.id === 'cpu').sub(vm)).toBe('50% of 8 vCPU');
        expect(columns.find((column) => column.id === 'memory').sub(vm)).toBe('16.0 GiB allocated');
    });

    it('sorts in both directions and keeps missing values last', () => {
        const memory = processColumns(host).find((column) => column.id === 'cpu').sort;
        const input = rows([process(1, 50, 1), process(2, null, 1), process(3, 200, 1)]);

        expect(sortRows(input, memory, 'desc').map((row) => row.key)).toEqual(['3', '1', '2']);
        expect(sortRows(input, memory, 'asc').map((row) => row.key)).toEqual(['1', '3', '2']);
    });

    it('names a recorded run by its rig folder and start time', () => {
        const run = { id: 'r', kind: 'untracked' as const, runKey: '/srv/uksf/flops-perf/altisops/profiles', label: 'x', start: '2026-12-03T19:46:08Z', end: null, instances: [] };

        expect(runElement(run).displayValue).toBe('altisops · 03 Dec, 19:46:08 (running)');
        expect(runElement({ ...run, kind: 'op', runKey: 'op', end: '2026-12-03T22:00:00Z' }).displayValue).toBe('Op · 03 Dec, 19:46:08');
    });

    it('combines a picked date with an HH:mm time and rejects bad times', () => {
        const date = new Date(2026, 11, 3, 0, 0);

        expect(withTime(date, '19:05')?.getHours()).toBe(19);
        expect(withTime(date, '19:05')?.getMinutes()).toBe(5);
        expect(withTime(date, '')?.getHours()).toBe(0);
        expect(withTime(date, '25:00')).toBeNull();
        expect(withTime(null, '10:00')).toBeNull();
    });
});
