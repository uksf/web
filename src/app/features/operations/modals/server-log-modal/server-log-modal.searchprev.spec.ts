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
    describe('searchPrev', () => {
        it('should do nothing when no search results', () => {
            component.searchResults = [];
            component.currentSearchIndex = -1;

            component.searchPrev();

            expect(component.currentSearchIndex).toBe(-1);
        });

        it('should go to previous result', () => {
            component.searchResults = [
                { lineIndex: 5, text: 'a' },
                { lineIndex: 10, text: 'b' },
                { lineIndex: 15, text: 'c' }
            ];
            component.currentSearchIndex = 2;

            component.searchPrev();

            expect(component.currentSearchIndex).toBe(1);
        });

        it('should wrap around to last result', () => {
            component.searchResults = [
                { lineIndex: 5, text: 'a' },
                { lineIndex: 10, text: 'b' },
                { lineIndex: 15, text: 'c' }
            ];
            component.currentSearchIndex = 0;

            component.searchPrev();

            expect(component.currentSearchIndex).toBe(2);
        });

        it('should disable tail when navigating to previous result', () => {
            component.searchResults = [
                { lineIndex: 5, text: 'a' },
                { lineIndex: 10, text: 'b' }
            ];
            component.currentSearchIndex = 1;
            component.tailEnabled = true;

            component.searchPrev();

            expect(component.tailEnabled).toBe(false);
            expect(component.currentSearchIndex).toBe(0);
        });
    });


    describe('findNearestSearchResult', () => {
        it('should return -1 when no search results', () => {
            component.searchResults = [];

            expect(component.findNearestSearchResult(50)).toBe(-1);
        });

        it('should return nearest result index', () => {
            component.searchResults = [
                { lineIndex: 10, text: 'a' },
                { lineIndex: 50, text: 'b' },
                { lineIndex: 100, text: 'c' }
            ];

            expect(component.findNearestSearchResult(45)).toBe(1);
        });

        it('should return exact match index', () => {
            component.searchResults = [
                { lineIndex: 10, text: 'a' },
                { lineIndex: 50, text: 'b' },
                { lineIndex: 100, text: 'c' }
            ];

            expect(component.findNearestSearchResult(100)).toBe(2);
        });

        it('should pick first result when equidistant', () => {
            component.searchResults = [
                { lineIndex: 10, text: 'a' },
                { lineIndex: 30, text: 'b' }
            ];

            expect(component.findNearestSearchResult(20)).toBe(0);
        });

        it('should handle line beyond last result', () => {
            component.searchResults = [
                { lineIndex: 10, text: 'a' },
                { lineIndex: 50, text: 'b' }
            ];

            expect(component.findNearestSearchResult(200)).toBe(1);
        });
    });


    describe('onLineClick', () => {
        it('should do nothing when no search results', () => {
            component.searchResults = [];
            component.currentSearchIndex = -1;

            component.onLineClick(50);

            expect(component.currentSearchIndex).toBe(-1);
        });

        it('should jump to the nearest search result', () => {
            component.searchResults = [
                { lineIndex: 10, text: 'a' },
                { lineIndex: 50, text: 'b' },
                { lineIndex: 100, text: 'c' }
            ];
            component.currentSearchIndex = 0;

            component.onLineClick(45);

            expect(component.currentSearchIndex).toBe(1);
        });

        it('should jump to exact match', () => {
            component.searchResults = [
                { lineIndex: 10, text: 'a' },
                { lineIndex: 50, text: 'b' },
                { lineIndex: 100, text: 'c' }
            ];

            component.onLineClick(100);

            expect(component.currentSearchIndex).toBe(2);
        });
    });


    describe('ReceiveLogAppend batching', () => {
        beforeEach(() => {
            component.ngOnInit();
        });

        it('should batch multiple rapid appends into a single flush', () => {
            signalRCallbacks['ReceiveLogAppend']('server1', 'Server', ['line1']);
            signalRCallbacks['ReceiveLogAppend']('server1', 'Server', ['line2']);

            expect(component.logLines).toEqual(['line1', 'line2']);
        });

        it('should clear pending buffer on switchSource', async () => {
            (component as any).pendingAppendLines = ['buffered'];

            await component.switchSource('HC1');

            expect((component as any).pendingAppendLines).toEqual([]);
        });
    });

});
