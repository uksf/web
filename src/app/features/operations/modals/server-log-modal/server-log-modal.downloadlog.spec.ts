import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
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
    describe('downloadLog', () => {
        let mockAnchor: any;
        let originalCreateElement: typeof document.createElement;
        let originalCreateObjectURL: typeof URL.createObjectURL;
        let originalRevokeObjectURL: typeof URL.revokeObjectURL;

        beforeEach(() => {
            mockAnchor = { href: '', download: '', click: vi.fn() };
            originalCreateElement = document.createElement.bind(document);
            vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
                if (tag === 'a') return mockAnchor;
                return originalCreateElement(tag);
            });
            originalCreateObjectURL = URL.createObjectURL;
            originalRevokeObjectURL = URL.revokeObjectURL;
            URL.createObjectURL = vi.fn().mockReturnValue('blob:test-url');
            URL.revokeObjectURL = vi.fn();
        });

        afterEach(() => {
            URL.createObjectURL = originalCreateObjectURL;
            URL.revokeObjectURL = originalRevokeObjectURL;
        });

        it('should call downloadLog with correct server and source', () => {
            component.ngOnInit();

            component.downloadLog();

            expect(mockGameServersService.downloadLog).toHaveBeenCalledWith('server1', 'Server');
        });

        it('should trigger a file download via anchor click', () => {
            component.ngOnInit();

            component.downloadLog();

            expect(mockAnchor.click).toHaveBeenCalled();
            expect(mockAnchor.download).toBe('Test Server_Server.rpt');
        });

        it('should set isDownloading to false after download completes', () => {
            component.ngOnInit();

            component.downloadLog();

            expect(component.isDownloading).toBe(false);
        });

        it('should use current activeSource for download', () => {
            component.ngOnInit();
            component.activeSource = 'HC1';

            component.downloadLog();

            expect(mockGameServersService.downloadLog).toHaveBeenCalledWith('server1', 'HC1');
        });

        it('should revoke the object URL after download', () => {
            component.ngOnInit();

            component.downloadLog();

            expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test-url');
        });
    });


    describe('close', () => {
        it('should close the dialog', () => {
            component.close();

            expect(mockDialogRef.close).toHaveBeenCalled();
        });
    });


    describe('isSearchMatch', () => {
        it('should return true for a matching line index', () => {
            component.searchMatchLines = new Set([5, 10, 15]);

            expect(component.isSearchMatch(10)).toBe(true);
        });

        it('should return false for a non-matching line index', () => {
            component.searchMatchLines = new Set([5, 10, 15]);

            expect(component.isSearchMatch(7)).toBe(false);
        });
    });


    describe('isActiveSearchMatch', () => {
        it('should return true when index matches current search result', () => {
            component.searchResults = [
                { lineIndex: 5, text: 'a' },
                { lineIndex: 10, text: 'b' }
            ];
            component.currentSearchIndex = 1;

            expect(component.isActiveSearchMatch(10)).toBe(true);
        });

        it('should return false when index does not match current search result', () => {
            component.searchResults = [
                { lineIndex: 5, text: 'a' },
                { lineIndex: 10, text: 'b' }
            ];
            component.currentSearchIndex = 0;

            expect(component.isActiveSearchMatch(10)).toBe(false);
        });

        it('should return false when currentSearchIndex is -1', () => {
            component.searchResults = [{ lineIndex: 5, text: 'a' }];
            component.currentSearchIndex = -1;

            expect(component.isActiveSearchMatch(5)).toBe(false);
        });

        it('should return false when currentSearchIndex is out of bounds', () => {
            component.searchResults = [{ lineIndex: 5, text: 'a' }];
            component.currentSearchIndex = 5;

            expect(component.isActiveSearchMatch(5)).toBe(false);
        });
    });


    describe('trackByIndex', () => {
        it('should return the index', () => {
            expect(component.trackByIndex(42)).toBe(42);
        });
    });


    describe('reconnection', () => {
        beforeEach(async () => {
            component.ngOnInit();
            await mockServersHub.connected;
        });

        it('should re-subscribe to the active source on reconnect', () => {
            mockServersHub.invoke.mockClear();

            reconnectedSubject.next();

            expect(mockServersHub.invoke).toHaveBeenCalledWith('SubscribeToLog', 'server1', 'Server');
        });

        it('should re-subscribe to the current source after switching', async () => {
            await component.switchSource('HC1');
            mockServersHub.invoke.mockClear();

            reconnectedSubject.next();

            expect(mockServersHub.invoke).toHaveBeenCalledWith('SubscribeToLog', 'server1', 'HC1');
        });

        it('should reset log state on reconnect', () => {
            signalRCallbacks['ReceiveLogContent']('server1', 'Server', ['line1', 'line2'], 0, true);
            expect(component.logLines.length).toBe(2);
            expect(component.isLoading).toBe(false);

            reconnectedSubject.next();

            expect(component.logLines).toEqual([]);
            expect(component.highlightedLines).toEqual([]);
            expect(component.isLoading).toBe(true);
            expect(component.searchResults).toEqual([]);
            expect(component.searchMatchLines.size).toBe(0);
            expect(component.currentSearchIndex).toBe(-1);
            expect(component.linkedLineIndex).toBe(-1);
        });

        it('should preserve tail mode on reconnect', () => {
            component.tailEnabled = true;

            reconnectedSubject.next();

            expect((component as any).scrollToBottomOnLoad).toBe(true);
        });

        it('should not set scrollToBottomOnLoad when tail is disabled', () => {
            component.tailEnabled = false;

            reconnectedSubject.next();

            expect((component as any).scrollToBottomOnLoad).toBe(false);
        });
    });

});
