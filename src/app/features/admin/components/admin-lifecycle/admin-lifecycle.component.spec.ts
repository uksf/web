import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { Subject, of, throwError } from 'rxjs';
import { UrlService } from '@app/core/services/url.service';
import { ServersHubService } from '@app/features/operations/services/servers-hub.service';
import { StopPhase } from '@app/features/operations/models/game-server';
import { GameServerLifecycle } from '../../models/server-lifecycle';
import { AdminLifecycleComponent, LIFECYCLE_POLL_MS, LIFECYCLE_PUSH_SETTLE_MS } from './admin-lifecycle.component';

function server(overrides: Partial<GameServerLifecycle> = {}, status: Partial<GameServerLifecycle['status']> = {}): GameServerLifecycle {
    return {
        serverId: 'main',
        name: 'Main',
        processId: null,
        processStartedAt: null,
        headlessClientProcesses: 0,
        status: {
            map: '',
            maxPlayers: '',
            parsedUptime: '',
            launching: false,
            stopPhase: StopPhase.None,
            killAllowedAt: null,
            running: false,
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
        producers: [],
        ...overrides
    };
}

const saving = server(
    {
        processId: 4100,
        processStartedAt: '2026-12-17T18:00:00Z',
        headlessClientProcesses: 2,
        session: { sessionId: 'run-a', mission: 'op.Altis', started: '2026-12-17T18:01:00Z', ended: null },
        lastSaveReport: { event: 'mission_ended', outcome: 'saved', reportedAt: '2026-12-17T18:30:00Z' },
        lastSave: { key: 'campaign', saveId: 'save-1', savedAt: '2026-12-17T18:29:00Z', inSession: true },
        producers: [
            { producerId: 1, role: 'server', tokenIssued: false, segments: 3, lastSegNo: 2, bytes: 2048, lastUploadAt: '2026-12-17T18:29:30Z' },
            { producerId: 2, role: 'client', tokenIssued: true, segments: 0, lastSegNo: 0, bytes: 0, lastUploadAt: null }
        ]
    },
    { running: true, stopPhase: StopPhase.Saving, stopRequestedAt: '2026-12-17T18:25:00Z', stopPhaseEnteredAt: '2026-12-17T18:31:00Z' }
);

describe('AdminLifecycleComponent', () => {
    let component: AdminLifecycleComponent;
    let http: { get: ReturnType<typeof vi.fn> };
    let hub: { connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn>; on: ReturnType<typeof vi.fn>; off: ReturnType<typeof vi.fn>; reconnected$: Subject<void> };
    let handlers: Record<string, () => void>;

    beforeEach(() => {
        vi.useFakeTimers();
        handlers = {};
        http = { get: vi.fn().mockReturnValue(of([saving, server({ serverId: 'idle', name: 'Idle' })])) };
        hub = {
            connect: vi.fn(),
            disconnect: vi.fn(),
            on: vi.fn((event: string, handler: () => void) => (handlers[event] = handler)),
            off: vi.fn(),
            reconnected$: new Subject<void>()
        };
        TestBed.configureTestingModule({
            providers: [
                AdminLifecycleComponent,
                { provide: HttpClient, useValue: http },
                { provide: UrlService, useValue: { apiUrl: 'http://api' } },
                { provide: ServersHubService, useValue: hub }
            ]
        });
        component = TestBed.inject(AdminLifecycleComponent);
        component.ngOnInit();
    });

    afterEach(() => vi.useRealTimers());

    it('loads every server lifecycle from the admin endpoint on init', () => {
        expect(http.get).toHaveBeenCalledWith('http://api/gameservers/lifecycle');
        expect(component.rows()).toEqual([
            {
                serverId: 'main',
                name: 'Main',
                process: 'stopping',
                processDetail: 'pid 4100, 2 HC processes',
                phase: 'saving',
                goal: 'shutdown',
                session: 'op.Altis (run-a)',
                producers: [],
                departed: [],
                diagnostics: ['#1 server: 3 segments uploaded (last #2, 2.0 KB)', '#2 client: nothing uploaded, token issued'],
                phases: [],
                saveReport: 'saved (mission_ended)',
                storedSave: 'campaign, this session',
                lastTransition: { label: 'entered saving', at: '2026-12-17T18:31:00Z' }
            },
            {
                serverId: 'idle',
                name: 'Idle',
                process: 'stopped',
                processDetail: '',
                phase: 'none',
                goal: 'none reported',
                session: 'none',
                producers: [],
                departed: [],
                diagnostics: [],
                phases: [],
                saveReport: 'none reported',
                storedSave: 'none stored',
                lastTransition: null
            }
        ]);
    });

    it('ages each reported phase from the refresh time', () => {
        http.get.mockReturnValue(
            of([
                server({
                    goal: 'end',
                    phase: 'capture',
                    phaseAt: '2026-12-18T18:00:18.000Z',
                    reportedProducers: [
                        { id: 1, role: 'server', seal: 'done', departed: false },
                        { id: 2, role: 'client', seal: '', departed: false }
                    ]
                }),
                server({ serverId: 'second', name: 'Second', goal: 'shutdown', phase: 'drain', phaseAt: '2026-12-18T17:59:55.000Z' })
            ])
        );
        vi.setSystemTime(Date.parse('2026-12-18T18:01:00.000Z') - LIFECYCLE_POLL_MS);

        vi.advanceTimersByTime(LIFECYCLE_POLL_MS);

        expect(component.rows()!.map((row) => [row.goal, row.phase])).toEqual([
            ['end', 'capture, 42s'],
            ['shutdown', 'drain, 1m 5s']
        ]);
        expect(component.rows()![0].producers).toEqual(['#1 server: done', '#2 client: open']);
        expect(component.updatedAt()).toEqual(new Date('2026-12-18T18:01:00.000Z'));
    });

    it('refetches after a lifecycle change signal settles', () => {
        http.get.mockClear();

        handlers['ReceiveLifecycleChanged']();
        vi.advanceTimersByTime(LIFECYCLE_PUSH_SETTLE_MS);

        expect(http.get).toHaveBeenCalledTimes(1);
    });

    it('labels launching, running and a process without status', () => {
        http.get.mockReturnValue(
            of([
                server({ serverId: 'a', processId: 1 }, { launching: true }),
                server({ serverId: 'b', processId: 2, processStartedAt: '2026-12-17T10:00:00Z' }, { running: true, startedAt: '2026-12-17T10:02:00Z' }),
                server({ serverId: 'c', processId: 3 })
            ])
        );

        vi.advanceTimersByTime(LIFECYCLE_POLL_MS);

        expect(component.rows()!.map((row) => [row.process, row.lastTransition?.label ?? null])).toEqual([
            ['launching', null],
            ['running', 'mission running'],
            ['process up, no status', null]
        ]);
    });

    it('refetches once after a burst of server pushes settles', () => {
        http.get.mockClear();

        handlers['ReceiveServerUpdate']();
        handlers['ReceiveServersUpdate']();
        handlers['ReceiveServerUpdate']();
        expect(http.get).not.toHaveBeenCalled();

        vi.advanceTimersByTime(LIFECYCLE_PUSH_SETTLE_MS);

        expect(http.get).toHaveBeenCalledTimes(1);
    });

    it('refetches after the hub reconnects', () => {
        http.get.mockClear();

        hub.reconnected$.next();

        expect(http.get).toHaveBeenCalledTimes(1);
    });

    it('keeps the last rows and shows the error when a refresh fails', () => {
        http.get.mockReturnValue(throwError(() => ({ message: 'Http failure 403' })));

        vi.advanceTimersByTime(LIFECYCLE_POLL_MS);

        expect(component.error()).toBe('Http failure 403');
        expect(component.rows()!.map((row) => row.name)).toEqual(['Main', 'Idle']);
    });

    it('stops listening to the servers hub on destroy', () => {
        component.ngOnDestroy();

        expect(hub.off).toHaveBeenCalledWith('ReceiveServersUpdate', handlers['ReceiveServersUpdate']);
        expect(hub.off).toHaveBeenCalledWith('ReceiveServerUpdate', handlers['ReceiveServerUpdate']);
        expect(hub.off).toHaveBeenCalledWith('ReceiveLifecycleChanged', handlers['ReceiveLifecycleChanged']);
        expect(hub.disconnect).toHaveBeenCalled();
    });
});
