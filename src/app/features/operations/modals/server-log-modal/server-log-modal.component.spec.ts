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
    describe('creation', () => {
        it('should create', () => {
            expect(component).toBeTruthy();
        });

        it('should set server from dialog data', () => {
            expect(component.server).toEqual(testServer);
        });

        it('should have default state', () => {
            expect(component.activeSource).toBe('Server');
            expect(component.logLines).toEqual([]);
            expect(component.highlightedLines).toEqual([]);
            expect(component.isLoading).toBe(true);
            expect(component.tailEnabled).toBe(true);
            expect(component.searchQuery).toBe('');
            expect(component.searchResults).toEqual([]);
            expect(component.currentSearchIndex).toBe(-1);
            expect(component.isDownloading).toBe(false);
        });

        it('should enable tail when server is running', () => {
            expect(component.tailEnabled).toBe(true);
        });
    });


    describe('tail auto-detection', () => {
        it('should enable tail when server is running', () => {
            expect(component.tailEnabled).toBe(true);
        });

        it('should disable tail for offline server', () => {
            component.server = { ...testServer, status: { ...testServer.status, running: false, launching: false, stopPhase: StopPhase.None } };
            component.tailEnabled = (component as any).isServerActive();
            expect(component.tailEnabled).toBe(false);
        });

        it('should enable tail when server is launching but not yet running', () => {
            component.server = { ...testServer, status: { ...testServer.status, running: false, launching: true, stopPhase: StopPhase.None } };
            component.tailEnabled = (component as any).isServerActive();
            expect(component.tailEnabled).toBe(true);
        });

        it('should enable tail when server is stopping', () => {
            component.server = { ...testServer, status: { ...testServer.status, running: false, launching: false, stopPhase: StopPhase.Stopping } };
            component.tailEnabled = (component as any).isServerActive();
            expect(component.tailEnabled).toBe(true);
        });

        it('should disable tail when server has no status', () => {
            component.server = { ...testServer, status: undefined as any };
            component.tailEnabled = (component as any).isServerActive();
            expect(component.tailEnabled).toBe(false);
        });
    });


    describe('ngOnInit', () => {
        it('should set sources from server data', () => {
            component.ngOnInit();

            expect(component.sources).toEqual(testSources);
        });

        it('should fallback to Server source when logSources is undefined', () => {
            TestBed.resetTestingModule();
            const serverWithoutSources = { ...testServer, logSources: undefined };
            TestBed.configureTestingModule({
                providers: [
                    ServerLogModalComponent,
                    { provide: MatDialogRef, useValue: mockDialogRef },
                    { provide: MAT_DIALOG_DATA, useValue: { server: serverWithoutSources } },
                    { provide: GameServersService, useValue: mockGameServersService },
                    { provide: ServersHubService, useValue: mockServersHub },
                    { provide: DomSanitizer, useValue: mockSanitizer }
                ]
            });

            const comp = TestBed.inject(ServerLogModalComponent);
            comp.ngOnInit();

            expect(comp.sources).toEqual([{ name: 'Server', isServer: true }]);
        });

        it('should connect to servers hub', () => {
            component.ngOnInit();

            expect(mockServersHub.connect).toHaveBeenCalled();
        });

        it('should register ReceiveLogContent handler', () => {
            component.ngOnInit();

            expect(mockServersHub.on).toHaveBeenCalledWith('ReceiveLogContent', expect.any(Function));
        });

        it('should register ReceiveLogAppend handler', () => {
            component.ngOnInit();

            expect(mockServersHub.on).toHaveBeenCalledWith('ReceiveLogAppend', expect.any(Function));
        });

        it('should subscribe to Server log on init', async () => {
            component.ngOnInit();
            await mockServersHub.connected;

            expect(mockServersHub.invoke).toHaveBeenCalledWith('SubscribeToLog', 'server1', 'Server');
        });
    });


    describe('ReceiveLogContent handler', () => {
        beforeEach(() => {
            component.ngOnInit();
        });

        it('should splice lines at the given start index', () => {
            signalRCallbacks['ReceiveLogContent']('server1', 'Server', ['line1', 'line2'], 0, false);

            expect(component.logLines).toEqual(['line1', 'line2']);
            expect(component.highlightedLines.length).toBe(2);
        });

        it('should set isLoading to false when isComplete is true', () => {
            signalRCallbacks['ReceiveLogContent']('server1', 'Server', ['line1'], 0, true);

            expect(component.isLoading).toBe(false);
        });

        it('should keep isLoading true when isComplete is false', () => {
            signalRCallbacks['ReceiveLogContent']('server1', 'Server', ['line1'], 0, false);

            expect(component.isLoading).toBe(true);
        });

        it('should ignore messages from a different server', () => {
            signalRCallbacks['ReceiveLogContent']('other-server', 'Server', ['line1'], 0, true);

            expect(component.logLines).toEqual([]);
            expect(component.isLoading).toBe(true);
        });

        it('should ignore messages from a different source', () => {
            signalRCallbacks['ReceiveLogContent']('server1', 'HC1', ['line1'], 0, true);

            expect(component.logLines).toEqual([]);
            expect(component.isLoading).toBe(true);
        });

        it('should call sanitizer.bypassSecurityTrustHtml for each line', () => {
            signalRCallbacks['ReceiveLogContent']('server1', 'Server', ['line1', 'line2'], 0, false);

            expect(mockSanitizer.bypassSecurityTrustHtml).toHaveBeenCalledTimes(2);
        });

        it('should splice at correct index when appending after existing lines', () => {
            signalRCallbacks['ReceiveLogContent']('server1', 'Server', ['line1', 'line2'], 0, false);
            signalRCallbacks['ReceiveLogContent']('server1', 'Server', ['line3'], 2, true);

            expect(component.logLines).toEqual(['line1', 'line2', 'line3']);
        });

        it('should trigger search when isComplete and searchQuery is set', () => {
            const searchSpy = vi.spyOn(component, 'search');
            component.searchQuery = 'error';

            signalRCallbacks['ReceiveLogContent']('server1', 'Server', ['error line'], 0, true);

            expect(searchSpy).toHaveBeenCalled();
        });

        it('should not trigger search when isComplete but searchQuery is empty', () => {
            const searchSpy = vi.spyOn(component, 'search');
            component.searchQuery = '';

            signalRCallbacks['ReceiveLogContent']('server1', 'Server', ['line'], 0, true);

            expect(searchSpy).not.toHaveBeenCalled();
        });
    });

});
