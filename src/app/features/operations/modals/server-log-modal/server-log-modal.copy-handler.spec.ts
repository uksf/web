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
    describe('copy handler', () => {
        let mockViewportEl: any;
        let mockViewport: any;
        let mockGetSelection: ReturnType<typeof vi.fn>;

        beforeEach(() => {
            component.ngOnInit();
            signalRCallbacks['ReceiveLogContent']('server1', 'Server', [
                'Line A',
                'Line B is a very long line that wraps',
                'Line C',
                'Line D',
                'Line E'
            ], 0, true);

            mockViewportEl = {
                contains: vi.fn().mockReturnValue(true),
                querySelectorAll: vi.fn().mockReturnValue([]),
                querySelector: vi.fn().mockReturnValue(null)
            };
            mockViewport = {
                elementRef: { nativeElement: mockViewportEl },
                scrollToIndex: vi.fn(),
                scrollTo: vi.fn(),
                scrollToOffset: vi.fn(),
                getViewportSize: vi.fn().mockReturnValue(400),
                elementScrolled: vi.fn().mockReturnValue(of())
            };
            (component as any)._viewport = mockViewport;

            mockGetSelection = vi.fn().mockReturnValue(null);
            (document as any).getSelection = mockGetSelection;
        });

        afterEach(() => {
            delete (document as any).getSelection;
        });

        function createCopyEvent(): ClipboardEvent {
            const clipboardData = { setData: vi.fn() };
            return {
                clipboardData,
                preventDefault: vi.fn()
            } as unknown as ClipboardEvent;
        }

        function createMockSelection(anchorNode: any, focusNode: any, intersectingElements: any[]) {
            const intersectSet = new Set(intersectingElements);
            return {
                isCollapsed: false,
                anchorNode,
                focusNode,
                focusOffset: 0,
                getRangeAt: vi.fn().mockReturnValue({
                    intersectsNode: (el: any) => intersectSet.has(el)
                })
            };
        }

        it('should not intercept copy when no selection exists', () => {
            const event = createCopyEvent();
            component.handleCopy(event);
            expect(event.preventDefault).not.toHaveBeenCalled();
        });

        it('should deduplicate wrapped lines when copying', () => {
            const insideNode = {};
            const el0 = { getAttribute: vi.fn().mockReturnValue('0') };
            const el1a = { getAttribute: vi.fn().mockReturnValue('1') };
            const el1b = { getAttribute: vi.fn().mockReturnValue('1') };
            const el2 = { getAttribute: vi.fn().mockReturnValue('2') };
            const allEls = [el0, el1a, el1b, el2];
            mockViewportEl.querySelectorAll.mockReturnValue(allEls);
            mockGetSelection.mockReturnValue(createMockSelection(insideNode, insideNode, allEls));

            const event = createCopyEvent();
            component.handleCopy(event);

            expect(event.preventDefault).toHaveBeenCalled();
            expect(event.clipboardData!.setData).toHaveBeenCalledWith(
                'text/plain',
                'Line A\nLine B is a very long line that wraps\nLine C'
            );
        });

        it('should use saved selection range to include lines that scrolled out of view', () => {
            const mockPreserver = (component as any).selectionPreserver;
            vi.spyOn(mockPreserver, 'getSelectionRange').mockReturnValue({
                anchor: { viewLineIndex: 1, charOffset: 0 },
                focus: { viewLineIndex: 3, charOffset: 6 }
            });

            const insideNode = {};
            const el2 = { getAttribute: vi.fn().mockReturnValue('2') };
            const el3 = { getAttribute: vi.fn().mockReturnValue('3') };
            mockViewportEl.querySelectorAll.mockReturnValue([el2, el3]);
            mockGetSelection.mockReturnValue(createMockSelection(insideNode, insideNode, [el2, el3]));

            const event = createCopyEvent();
            component.handleCopy(event);

            expect(event.clipboardData!.setData).toHaveBeenCalledWith(
                'text/plain',
                'Line B is a very long line that wraps\nLine C\nLine D'
            );
        });

        it('should use charOffset for partial first and last lines when copying', () => {
            const mockPreserver = (component as any).selectionPreserver;
            vi.spyOn(mockPreserver, 'getSelectionRange').mockReturnValue({
                anchor: { viewLineIndex: 0, charOffset: 5 },
                focus: { viewLineIndex: 2, charOffset: 4 }
            });

            const insideNode = {};
            mockViewportEl.querySelectorAll.mockReturnValue([]);
            mockGetSelection.mockReturnValue(createMockSelection(insideNode, insideNode, []));

            const event = createCopyEvent();
            component.handleCopy(event);

            expect(event.clipboardData!.setData).toHaveBeenCalledWith(
                'text/plain',
                'A\nLine B is a very long line that wraps\nLine'
            );
        });

        it('should handle single-line partial selection with charOffset', () => {
            const mockPreserver = (component as any).selectionPreserver;
            vi.spyOn(mockPreserver, 'getSelectionRange').mockReturnValue({
                anchor: { viewLineIndex: 1, charOffset: 5 },
                focus: { viewLineIndex: 1, charOffset: 10 }
            });

            const insideNode = {};
            mockViewportEl.querySelectorAll.mockReturnValue([]);
            mockGetSelection.mockReturnValue(createMockSelection(insideNode, insideNode, []));

            const event = createCopyEvent();
            component.handleCopy(event);

            expect(event.clipboardData!.setData).toHaveBeenCalledWith(
                'text/plain',
                'B is '
            );
        });

        it('should copy only selected lines, not all lines', () => {
            const insideNode = {};
            const el1 = { getAttribute: vi.fn().mockReturnValue('1') };
            const el2 = { getAttribute: vi.fn().mockReturnValue('2') };
            mockViewportEl.querySelectorAll.mockReturnValue([
                { getAttribute: vi.fn().mockReturnValue('0') },
                el1,
                el2,
                { getAttribute: vi.fn().mockReturnValue('3') }
            ]);
            mockGetSelection.mockReturnValue(createMockSelection(insideNode, insideNode, [el1, el2]));

            const event = createCopyEvent();
            component.handleCopy(event);

            expect(event.clipboardData!.setData).toHaveBeenCalledWith(
                'text/plain',
                'Line B is a very long line that wraps\nLine C'
            );
        });
    });


    describe('search highlighting', () => {
        beforeEach(() => {
            component.ngOnInit();
        });

        it('should include search term markup when search query is set and content arrives', () => {
            component.searchQuery = 'error';
            signalRCallbacks['ReceiveLogContent']('server1', 'Server', ['an error occurred'], 0, true);

            const calls = mockSanitizer.bypassSecurityTrustHtml.mock.calls.map((c: any[]) => c[0]);
            const hasSearchMark = calls.some((html: string) => html.includes('search-term'));
            expect(hasSearchMark).toBe(true);
        });

        it('should not include search term markup when searchQuery is empty', () => {
            component.searchQuery = '';
            signalRCallbacks['ReceiveLogContent']('server1', 'Server', ['an error occurred'], 0, true);

            const calls = mockSanitizer.bypassSecurityTrustHtml.mock.calls.map((c: any[]) => c[0]);
            const hasSearchMark = calls.some((html: string) => html.includes('search-term'));
            expect(hasSearchMark).toBe(false);
        });
    });
});
