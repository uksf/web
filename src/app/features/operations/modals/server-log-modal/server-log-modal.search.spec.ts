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
    describe('search', () => {
        beforeEach(() => {
            component.ngOnInit();
        });

        it('should clear results when query is empty', () => {
            component.searchResults = [{ lineIndex: 0, text: 'old' }];
            component.searchMatchLines = new Set([0]);
            component.currentSearchIndex = 0;
            component.searchQuery = '';

            component.search();

            expect(component.searchResults).toEqual([]);
            expect(component.searchMatchLines.size).toBe(0);
            expect(component.currentSearchIndex).toBe(-1);
        });

        it('should clear results when query is whitespace', () => {
            component.searchQuery = '   ';

            component.search();

            expect(component.currentSearchIndex).toBe(-1);
        });

        it('should reset to base highlights when clearing search', () => {
            signalRCallbacks['ReceiveLogContent']('server1', 'Server', ['line1', 'line2'], 0, true);
            const baseLines = [...component.highlightedLines];

            component.searchResults = [{ lineIndex: 0, text: 'line1' }];
            component.highlightedLines = ['modified' as any, 'modified' as any];
            component.searchQuery = '';

            component.search();

            expect(component.highlightedLines).toEqual(baseLines);
        });

        it('should find matching lines from loaded log data', () => {
            signalRCallbacks['ReceiveLogContent']('server1', 'Server', [
                'no match here',
                'error at line 1',
                'another line',
                'error at line 3',
                'final line'
            ], 0, true);
            component.searchQuery = 'error';

            component.search();

            expect(component.searchResults).toHaveLength(2);
            expect(component.searchResults[0]).toEqual({ lineIndex: 1, text: 'error at line 1' });
            expect(component.searchResults[1]).toEqual({ lineIndex: 3, text: 'error at line 3' });
            expect(component.searchMatchLines.has(1)).toBe(true);
            expect(component.searchMatchLines.has(3)).toBe(true);
            expect(component.totalMatches).toBe(2);
            expect(component.currentSearchIndex).toBe(0);
        });

        it('should search case-insensitively', () => {
            signalRCallbacks['ReceiveLogContent']('server1', 'Server', [
                'ERROR uppercase',
                'error lowercase',
                'no match'
            ], 0, true);
            component.searchQuery = 'Error';

            component.search();

            expect(component.searchResults).toHaveLength(2);
        });

        it('should set currentSearchIndex to -1 when no results', () => {
            signalRCallbacks['ReceiveLogContent']('server1', 'Server', ['some line'], 0, true);
            component.searchQuery = 'nonexistent';

            component.search();

            expect(component.currentSearchIndex).toBe(-1);
        });

        it('should rehighlight only matched lines after search', () => {
            signalRCallbacks['ReceiveLogContent']('server1', 'Server', ['error here', 'no match'], 0, true);
            component.searchQuery = 'error';
            mockSanitizer.bypassSecurityTrustHtml.mockClear();

            component.search();

            expect(mockSanitizer.bypassSecurityTrustHtml).toHaveBeenCalledTimes(1);
        });

        it('should not scroll to search result when tail is enabled', () => {
            signalRCallbacks['ReceiveLogContent']('server1', 'Server', [
                'no match here',
                'error at line 1',
                'another line'
            ], 0, true);
            component.tailEnabled = true;
            component.searchQuery = 'error';

            component.search();

            expect(component.searchResults).toHaveLength(1);
            expect(component.currentSearchIndex).toBe(0);
            expect(component.tailEnabled).toBe(true);
        });
    });


    describe('onSearchChange', () => {
        beforeEach(() => {
            vi.useFakeTimers();
            component.ngOnInit();
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        it('should debounce and call search after 50ms', () => {
            component.searchQuery = 'test';
            const searchSpy = vi.spyOn(component, 'search');

            component.onSearchChange();

            expect(searchSpy).not.toHaveBeenCalled();

            vi.advanceTimersByTime(50);

            expect(searchSpy).toHaveBeenCalledOnce();
        });

        it('should cancel previous debounce when called again', () => {
            component.searchQuery = 'test';
            const searchSpy = vi.spyOn(component, 'search');

            component.onSearchChange();
            vi.advanceTimersByTime(30);
            component.onSearchChange();
            vi.advanceTimersByTime(30);

            expect(searchSpy).not.toHaveBeenCalled();

            vi.advanceTimersByTime(20);

            expect(searchSpy).toHaveBeenCalledOnce();
        });
    });


    describe('searchNext', () => {
        it('should do nothing when no search results', () => {
            component.searchResults = [];
            component.currentSearchIndex = -1;

            component.searchNext();

            expect(component.currentSearchIndex).toBe(-1);
        });

        it('should advance to next result', () => {
            component.searchResults = [
                { lineIndex: 5, text: 'a' },
                { lineIndex: 10, text: 'b' },
                { lineIndex: 15, text: 'c' }
            ];
            component.currentSearchIndex = 0;

            component.searchNext();

            expect(component.currentSearchIndex).toBe(1);
        });

        it('should wrap around to first result', () => {
            component.searchResults = [
                { lineIndex: 5, text: 'a' },
                { lineIndex: 10, text: 'b' }
            ];
            component.currentSearchIndex = 1;

            component.searchNext();

            expect(component.currentSearchIndex).toBe(0);
        });

        it('should disable tail when navigating to next result', () => {
            component.searchResults = [
                { lineIndex: 5, text: 'a' },
                { lineIndex: 10, text: 'b' }
            ];
            component.currentSearchIndex = 0;
            component.tailEnabled = true;

            component.searchNext();

            expect(component.tailEnabled).toBe(false);
            expect(component.currentSearchIndex).toBe(1);
        });
    });

});
