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
    describe('ngOnDestroy', () => {
        it('should clean up handlers and disconnect hub', () => {
            component.ngOnInit();

            component.ngOnDestroy();

            expect(mockServersHub.off).toHaveBeenCalledWith('ReceiveLogContent', expect.any(Function));
            expect(mockServersHub.off).toHaveBeenCalledWith('ReceiveLogAppend', expect.any(Function));
            expect(mockServersHub.invoke).toHaveBeenCalledWith('UnsubscribeFromLog', 'server1', 'Server');
            expect(mockServersHub.disconnect).toHaveBeenCalled();
        });

        it('should remove wheel event listener from viewport', () => {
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
                elementScrolled: () => new Subject<void>().asObservable()
            } as any;
            component.viewport = mockVp;
            component.ngOnInit();

            component.ngOnDestroy();

            expect(mockNativeElement.removeEventListener).toHaveBeenCalledWith('wheel', expect.any(Function));
        });

        it('should unsubscribe from the active source on destroy', async () => {
            component.ngOnInit();
            await component.switchSource('HC1');

            component.ngOnDestroy();

            expect(mockServersHub.invoke).toHaveBeenCalledWith('UnsubscribeFromLog', 'server1', 'HC1');
        });

        it('should not throw when hubConnection is not set', () => {
            expect(() => component.ngOnDestroy()).not.toThrow();
        });
    });


    describe('scrollToLine from dialog data', () => {
        it('should disable tail when scrollToLine is provided', () => {
            TestBed.resetTestingModule();
            TestBed.configureTestingModule({
                providers: [
                    ServerLogModalComponent,
                    { provide: MatDialogRef, useValue: mockDialogRef },
                    { provide: MAT_DIALOG_DATA, useValue: { server: testServer, scrollToLine: 42 } },
                    { provide: GameServersService, useValue: mockGameServersService },
                    { provide: ServersHubService, useValue: mockServersHub },
                    { provide: DomSanitizer, useValue: mockSanitizer }
                ]
            });

            const comp = TestBed.inject(ServerLogModalComponent);
            expect(comp.tailEnabled).toBe(false);
        });
    });


    describe('copyLineLink', () => {
        let writeTextSpy: ReturnType<typeof vi.fn>;

        beforeEach(() => {
            writeTextSpy = vi.fn().mockResolvedValue(undefined);
            Object.defineProperty(navigator, 'clipboard', {
                value: { writeText: writeTextSpy },
                writable: true,
                configurable: true
            });
            (globalThis as any).window = { location: { origin: 'http://localhost:4200' } };
        });

        afterEach(() => {
            delete (globalThis as any).window;
        });

        it('should copy a URL with server id and line number to clipboard', () => {
            const event = { stopPropagation: vi.fn() } as unknown as MouseEvent;

            component.copyLineLink(event, 41);

            expect(event.stopPropagation).toHaveBeenCalled();
            expect(writeTextSpy).toHaveBeenCalledWith(
                expect.stringContaining('/operations/servers?log=server1&line=42')
            );
        });

        it('should use 1-based line number', () => {
            const event = { stopPropagation: vi.fn() } as unknown as MouseEvent;

            component.copyLineLink(event, 0);

            expect(writeTextSpy).toHaveBeenCalledWith(
                expect.stringContaining('&line=1')
            );
        });
    });


    describe('onKeydown', () => {
        it('should scroll to top and disable tail on Home key', () => {
            const mockViewport = { scrollToIndex: vi.fn() } as any;
            (component as any)._viewport = mockViewport;
            component.tailEnabled = true;

            const event = { key: 'Home', preventDefault: vi.fn() } as unknown as KeyboardEvent;
            component.onKeydown(event);

            expect(event.preventDefault).toHaveBeenCalled();
            expect(component.tailEnabled).toBe(false);
            expect(mockViewport.scrollToIndex).toHaveBeenCalledWith(0);
        });

        it('should scroll to bottom on End key', () => {
            const mockViewport = { scrollTo: vi.fn() } as any;
            (component as any)._viewport = mockViewport;

            const event = { key: 'End', preventDefault: vi.fn() } as unknown as KeyboardEvent;
            component.onKeydown(event);

            expect(event.preventDefault).toHaveBeenCalled();
            expect(mockViewport.scrollTo).toHaveBeenCalledWith({ bottom: 0 });
        });

        it('should not prevent default for other keys', () => {
            const event = { key: 'a', preventDefault: vi.fn() } as unknown as KeyboardEvent;
            component.onKeydown(event);

            expect(event.preventDefault).not.toHaveBeenCalled();
        });

        it('should handle Home when viewport is not set', () => {
            component.viewport = undefined;

            const event = { key: 'Home', preventDefault: vi.fn() } as unknown as KeyboardEvent;
            expect(() => component.onKeydown(event)).not.toThrow();
        });

        it('should not intercept Home/End when focused on an input element', () => {
            const mockViewport = { scrollToIndex: vi.fn() } as any;
            (component as any)._viewport = mockViewport;

            const event = { key: 'Home', preventDefault: vi.fn(), target: { tagName: 'INPUT' } } as unknown as KeyboardEvent;
            component.onKeydown(event);

            expect(event.preventDefault).not.toHaveBeenCalled();
            expect(mockViewport.scrollToIndex).not.toHaveBeenCalled();
        });
    });

});
