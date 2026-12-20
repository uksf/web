import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { DomSanitizer } from '@angular/platform-browser';
import { of, Subject } from 'rxjs';

import { ServersHubService } from '../../services/servers-hub.service';
import { GameServersService } from '../../services/game-servers.service';
import { ServerLogModalComponent } from './server-log-modal.component';
import { RptLogSource, StopPhase } from '../../models/game-server';

describe('ServerLogModalComponent', () => {
    let component: ServerLogModalComponent;
    let mockDialogRef: any;
    let mockGameServersService: any;
    let mockServersHub: any;
    let mockSanitizer: any;
    let signalRCallbacks: Record<string, (...args: unknown[]) => void>;
    let reconnectedSubject: Subject<void>;

    const testSources: RptLogSource[] = [
        { name: 'Server', isServer: true },
        { name: 'HC1', isServer: false }
    ];

    const testServer = {
        id: 'server1',
        name: 'Test Server',
        logSources: testSources,
        status: {
            parsedUptime: '00:00:00',
            stopPhase: StopPhase.None,
            launching: false,
            running: true,
            mission: 'test_mission',
            players: ['uid1', 'uid2', 'uid3', 'uid4', 'uid5']
        }
    };

    beforeEach(() => {
        signalRCallbacks = {};
        reconnectedSubject = new Subject<void>();

        mockDialogRef = { close: vi.fn() };

        mockGameServersService = {
            downloadLog: vi.fn().mockReturnValue(of(new Blob(['test log content'])))
        };

        mockServersHub = {
            connect: vi.fn(),
            disconnect: vi.fn(),
            on: vi.fn((event: string, callback: (...args: unknown[]) => void) => {
                signalRCallbacks[event] = callback;
            }),
            off: vi.fn(),
            invoke: vi.fn().mockResolvedValue(undefined),
            connected: Promise.resolve(),
            reconnected$: reconnectedSubject.asObservable()
        };

        mockSanitizer = {
            bypassSecurityTrustHtml: vi.fn((html: string) => html)
        };

        TestBed.configureTestingModule({
            providers: [
                ServerLogModalComponent,
                { provide: MatDialogRef, useValue: mockDialogRef },
                { provide: MAT_DIALOG_DATA, useValue: { server: testServer } },
                { provide: GameServersService, useValue: mockGameServersService },
                { provide: ServersHubService, useValue: mockServersHub },
                { provide: DomSanitizer, useValue: mockSanitizer }
            ]
        });

        component = TestBed.inject(ServerLogModalComponent);
    });
    describe('ReceiveLogAppend handler', () => {
        beforeEach(() => {
            component.ngOnInit();
        });

        it('should push new lines', () => {
            signalRCallbacks['ReceiveLogAppend']('server1', 'Server', ['appended line']);

            expect(component.logLines).toEqual(['appended line']);
            expect(component.highlightedLines.length).toBe(1);
        });

        it('should append to existing lines', () => {
            component.logLines = ['existing'];
            component.highlightedLines = ['existing' as any];

            signalRCallbacks['ReceiveLogAppend']('server1', 'Server', ['new line']);

            expect(component.logLines).toEqual(['existing', 'new line']);
        });

        it('should ignore messages from a different server', () => {
            signalRCallbacks['ReceiveLogAppend']('other-server', 'Server', ['line']);

            expect(component.logLines).toEqual([]);
        });

        it('should ignore messages from a different source', () => {
            signalRCallbacks['ReceiveLogAppend']('server1', 'HC1', ['line']);

            expect(component.logLines).toEqual([]);
        });
    });


    describe('switchSource', () => {
        beforeEach(async () => {
            component.ngOnInit();
            await mockServersHub.connected;
            mockServersHub.invoke.mockClear();
        });

        it('should not switch when source is the same', async () => {
            await component.switchSource('Server');

            expect(mockServersHub.invoke).not.toHaveBeenCalled();
        });

        it('should not switch when source is empty', async () => {
            await component.switchSource('');

            expect(mockServersHub.invoke).not.toHaveBeenCalled();
        });

        it('should unsubscribe from old source', async () => {
            await component.switchSource('HC1');

            expect(mockServersHub.invoke).toHaveBeenCalledWith('UnsubscribeFromLog', 'server1', 'Server');
        });

        it('should subscribe to new source', async () => {
            await component.switchSource('HC1');

            expect(mockServersHub.invoke).toHaveBeenCalledWith('SubscribeToLog', 'server1', 'HC1');
        });

        it('should reset log state', async () => {
            component.logLines = ['old'];
            component.highlightedLines = ['old' as any];
            component.isLoading = false;
            component.searchResults = [{ lineIndex: 0, text: 'match' }];
            component.searchMatchLines = new Set([0]);
            component.currentSearchIndex = 0;
            component.linkedLineIndex = 5;

            await component.switchSource('HC1');

            expect(component.logLines).toEqual([]);
            expect(component.highlightedLines).toEqual([]);
            expect(component.isLoading).toBe(true);
            expect(component.searchResults).toEqual([]);
            expect(component.searchMatchLines.size).toBe(0);
            expect(component.currentSearchIndex).toBe(-1);
            expect(component.linkedLineIndex).toBe(-1);
        });

        it('should update activeSource', async () => {
            await component.switchSource('HC1');

            expect(component.activeSource).toBe('HC1');
        });
    });


    describe('toggleTail', () => {
        it('should toggle tailEnabled from true to false', () => {
            component.tailEnabled = true;

            component.toggleTail();

            expect(component.tailEnabled).toBe(false);
        });

        it('should toggle tailEnabled from false to true', () => {
            component.tailEnabled = false;

            component.toggleTail();

            expect(component.tailEnabled).toBe(true);
        });
    });

});
