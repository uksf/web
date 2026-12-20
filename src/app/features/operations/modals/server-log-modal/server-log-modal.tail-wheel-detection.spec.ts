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
    describe('tail wheel detection', () => {
        it('should disable tail when user scrolls up via wheel', () => {
            const mockNativeElement = {
                scrollTop: 0, clientHeight: 500, scrollHeight: 2000,
                addEventListener: vi.fn(),
                removeEventListener: vi.fn()
            };
            const mockVp = {
                scrollTo: vi.fn(),
                scrollToOffset: vi.fn(),
                getViewportSize: vi.fn().mockReturnValue(500),
                elementRef: { nativeElement: mockNativeElement },
                elementScrolled: () => new Subject<void>().asObservable()
            } as any;

            component.viewport = mockVp;
            component.tailEnabled = true;

            const wheelCall = mockNativeElement.addEventListener.mock.calls.find(
                (c: any[]) => c[0] === 'wheel'
            );
            expect(wheelCall).toBeTruthy();
            const wheelHandler = wheelCall[1];

            wheelHandler({ deltaY: -100 } as WheelEvent);

            expect(component.tailEnabled).toBe(false);
        });

        it('should not disable tail when user scrolls down via wheel', () => {
            const mockNativeElement = {
                scrollTop: 0, clientHeight: 500, scrollHeight: 2000,
                addEventListener: vi.fn(),
                removeEventListener: vi.fn()
            };
            const mockVp = {
                scrollTo: vi.fn(),
                scrollToOffset: vi.fn(),
                getViewportSize: vi.fn().mockReturnValue(500),
                elementRef: { nativeElement: mockNativeElement },
                elementScrolled: () => new Subject<void>().asObservable()
            } as any;

            component.viewport = mockVp;
            component.tailEnabled = true;

            const wheelCall = mockNativeElement.addEventListener.mock.calls.find(
                (c: any[]) => c[0] === 'wheel'
            );
            const wheelHandler = wheelCall[1];

            wheelHandler({ deltaY: 100 } as WheelEvent);

            expect(component.tailEnabled).toBe(true);
        });

        it('should not react to wheel when tail is already disabled', () => {
            const mockNativeElement = {
                scrollTop: 0, clientHeight: 500, scrollHeight: 2000,
                addEventListener: vi.fn(),
                removeEventListener: vi.fn()
            };
            const mockVp = {
                scrollTo: vi.fn(),
                scrollToOffset: vi.fn(),
                getViewportSize: vi.fn().mockReturnValue(500),
                elementRef: { nativeElement: mockNativeElement },
                elementScrolled: () => new Subject<void>().asObservable()
            } as any;

            component.viewport = mockVp;
            component.tailEnabled = false;

            const wheelCall = mockNativeElement.addEventListener.mock.calls.find(
                (c: any[]) => c[0] === 'wheel'
            );
            const wheelHandler = wheelCall[1];

            wheelHandler({ deltaY: -100 } as WheelEvent);

            expect(component.tailEnabled).toBe(false);
        });
    });


    describe('minimap integration', () => {
        beforeEach(() => {
            component.ngOnInit();
        });

        it('should expose viewportScrollOffset', () => {
            expect(component.viewportScrollOffset).toBe(0);
        });

        it('should expose viewportVisibleSize', () => {
            expect(component.viewportVisibleSize).toBe(0);
        });

        it('should expose totalScrollHeight', () => {
            expect(component.totalScrollHeight).toBe(0);
        });

        it('should handle onMinimapScrollToLine', () => {
            component.viewport = {
                scrollToOffset: vi.fn(),
                getViewportSize: vi.fn().mockReturnValue(500),
                elementRef: { nativeElement: { scrollTop: 0, scrollHeight: 1000, addEventListener: vi.fn(), removeEventListener: vi.fn() } },
                elementScrolled: () => new Subject<void>().asObservable()
            } as any;

            component.onMinimapScrollToLine(50);

            expect(component.viewport.scrollToOffset).toHaveBeenCalledWith(760);
        });

        it('should disable tail when user scrolls via minimap line', () => {
            component.viewport = {
                scrollToOffset: vi.fn(),
                getViewportSize: vi.fn().mockReturnValue(500),
                elementRef: { nativeElement: { scrollTop: 0, scrollHeight: 1000, addEventListener: vi.fn(), removeEventListener: vi.fn() } },
                elementScrolled: () => new Subject<void>().asObservable()
            } as any;
            component.tailEnabled = true;

            component.onMinimapScrollToLine(50);

            expect(component.tailEnabled).toBe(false);
        });

        it('should disable tail when user scrolls via minimap offset', () => {
            component.viewport = {
                scrollToOffset: vi.fn(),
                getViewportSize: vi.fn().mockReturnValue(500),
                elementRef: { nativeElement: { scrollTop: 0, scrollHeight: 1000, addEventListener: vi.fn(), removeEventListener: vi.fn() } },
                elementScrolled: () => new Subject<void>().asObservable()
            } as any;
            component.tailEnabled = true;

            component.onMinimapScrollToOffset(500);

            expect(component.tailEnabled).toBe(false);
        });

        it('should not disable tail on programmatic scroll (no wheel event fired)', () => {
            const scrollSubject = new Subject<void>();
            const mockNativeElement = {
                scrollTop: 0, scrollHeight: 1000,
                addEventListener: vi.fn(),
                removeEventListener: vi.fn()
            };
            const mockVp = {
                scrollTo: vi.fn(),
                scrollToOffset: vi.fn(),
                getViewportSize: vi.fn().mockReturnValue(500),
                elementRef: { nativeElement: mockNativeElement },
                elementScrolled: () => scrollSubject.asObservable()
            } as any;

            component.viewport = mockVp;
            component.tailEnabled = true;

            (component as any).scrollToBottom();

            scrollSubject.next();

            expect(component.tailEnabled).toBe(true);
        });

    });

});
