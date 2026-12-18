import { describe, it, expect } from 'vitest';
import { StopPhase } from '@app/features/operations/models/game-server';
import { GameServerLifecycle } from '../../models/server-lifecycle';
import { lifecycleRow } from './lifecycle-rows';

const now = Date.parse('2026-12-18T18:00:12.000Z');

function server(overrides: Partial<GameServerLifecycle> = {}, status: Partial<GameServerLifecycle['status']> = {}): GameServerLifecycle {
    return {
        serverId: 'main',
        name: 'Main',
        processId: 4100,
        processStartedAt: '2026-12-18T17:00:00Z',
        headlessClientProcesses: 1,
        status: {
            map: '',
            maxPlayers: '',
            parsedUptime: '',
            launching: false,
            stopPhase: StopPhase.None,
            killAllowedAt: null,
            running: true,
            mission: '',
            players: [],
            startedAt: null,
            stopRequestedAt: null,
            stopPhaseEnteredAt: null,
            lastEventReceived: null,
            currentMissionSessionId: null,
            ...status
        },
        lastSaveReport: null,
        session: null,
        lastSave: null,
        producers: [{ producerId: 1, role: 'server', tokenIssued: false, segments: 3, lastSegNo: 2, bytes: 2048, lastUploadAt: null }],
        ...overrides
    };
}

describe('lifecycleRow', () => {
    it('merges a reported seal with the uploads of the same producer', () => {
        const row = lifecycleRow(
            server({
                goal: 'end',
                phase: 'capture',
                phaseAt: '2026-12-18T18:00:00.000Z',
                reportedProducers: [{ id: 1, role: 'server', seal: 'done', departed: false }]
            }),
            now
        );

        expect(row.goal).toBe('end');
        expect(row.phase).toBe('capture, 12s');
        expect(row.producers).toEqual(['#1 server: done, 3 segments uploaded (last #2, 2.0 KB)']);
        expect(row.departed).toEqual([]);
    });

    it('keeps an upload-only producer beside a reported-only headless client', () => {
        const row = lifecycleRow(
            server({
                producers: [{ producerId: 2, role: 'client', tokenIssued: true, segments: 1, lastSegNo: 1, bytes: 512, lastUploadAt: null }],
                reportedProducers: [{ id: 3, role: 'hc', seal: '', departed: false }]
            }),
            now
        );

        expect(row.producers).toEqual(['#3 hc: open']);
        expect(row.diagnostics).toEqual(['#2 client: 1 segment uploaded (last #1, 512 B), token issued']);
    });

    it('lists a departed producer apart from the active ones with its seal still open', () => {
        const row = lifecycleRow(
            server({
                reportedProducers: [
                    { id: 1, role: 'server', seal: '', departed: false },
                    { id: 2, role: 'client', seal: '', departed: true },
                    { id: 3, role: 'client', seal: '', departed: false },
                    { id: 4, role: 'hc', seal: '', departed: true }
                ]
            }),
            now
        );

        expect(row.producers).toEqual(['#1 server: open, 3 segments uploaded (last #2, 2.0 KB)', '#3 client: open']);
        expect(row.departed).toEqual(['#2 client: open', '#4 hc: open']);
    });

    it('shows minutes when the phase is older than a minute', () => {
        const row = lifecycleRow(server({ goal: 'shutdown', phase: 'drain', phaseAt: '2026-12-18T17:58:40.000Z' }), now);

        expect(row.phase).toBe('drain, 1m 32s');
        expect(row.goal).toBe('shutdown');
    });

    it('keeps the shutdown phase and uploaded producers when the modpack reports none', () => {
        const row = lifecycleRow(server({}, { stopPhase: StopPhase.Saving, stopRequestedAt: '2026-12-18T17:59:00Z' }), now);

        expect(row.phase).toBe('saving');
        expect(row.goal).toBe('shutdown');
        expect(row.producers).toEqual([]);
        expect(row.departed).toEqual([]);
        expect(row.diagnostics).toEqual(['#1 server: 3 segments uploaded (last #2, 2.0 KB)']);
    });

    it('does not mark an evicted token or stored segments active when departure history is capped', () => {
        const departed = Array.from({ length: 20 }, (_, index) => ({ id: index + 7, role: 'client', seal: '', departed: true }));
        const row = lifecycleRow(
            server({
                reportedProducers: [{ id: 1, role: 'server', seal: '', departed: false }, ...departed, { id: 27, role: 'client', seal: '', departed: false }],
                producers: [
                    { producerId: 2, role: 'client', tokenIssued: true, segments: 0, lastSegNo: 0, bytes: 0, lastUploadAt: null },
                    { producerId: 3, role: 'client', tokenIssued: false, segments: 2, lastSegNo: 1, bytes: 400, lastUploadAt: null }
                ]
            }),
            now
        );

        expect(row.producers.filter((line) => line.startsWith('#2 ') || line.startsWith('#3 '))).toEqual([]);
        expect(row.departed).toHaveLength(20);
        expect(row.producers).toContain('#27 client: open');
        expect(row.diagnostics).toEqual(['#2 client: nothing uploaded, token issued', '#3 client: 2 segments uploaded (last #1, 400 B)']);
        expect(row.diagnostics.join(' ')).not.toContain('open');
    });

    it('exposes a released-modpack upload without claiming presence', () => {
        const row = lifecycleRow(
            server({
                reportedProducers: [],
                producers: [{ producerId: 4, role: 'client', tokenIssued: true, segments: 1, lastSegNo: 1, bytes: 128, lastUploadAt: null }]
            }),
            now
        );

        expect(row.producers).toEqual([]);
        expect(row.departed).toEqual([]);
        expect(row.diagnostics).toEqual(['#4 client: 1 segment uploaded (last #1, 128 B), token issued']);
        expect(row.diagnostics.join(' ')).not.toContain('open');
    });

    it('keeps restart:shutdown before shutdown:drain and invents no history for a legacy row', () => {
        const row = lifecycleRow(
            server({
                phases: [
                    { goal: 'restart', phase: 'shutdown', at: '2026-12-18T18:00:01.000Z' },
                    { goal: 'shutdown', phase: 'drain', at: '2026-12-18T18:00:09.000Z' }
                ]
            }),
            now
        );

        expect(row.phases).toEqual([
            { label: 'restart:shutdown', at: '2026-12-18T18:00:01.000Z' },
            { label: 'shutdown:drain', at: '2026-12-18T18:00:09.000Z' }
        ]);
        expect(lifecycleRow(server(), now).phases).toEqual([]);
    });
});
