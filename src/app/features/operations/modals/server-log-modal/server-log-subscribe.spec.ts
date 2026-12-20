import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { DomSanitizer } from '@angular/platform-browser';
import { Observable, Subject } from 'rxjs';

import { ServersHubService } from '../../services/servers-hub.service';
import { GameServersService } from '../../services/game-servers.service';
import { ServerLogModalComponent } from './server-log-modal.component';
import { StopPhase } from '../../models/game-server';

describe('ServerLogModalComponent subscribe guards', () => {
    let component: ServerLogModalComponent;
    let mockServersHub: {
        connect: ReturnType<typeof vi.fn>;
        disconnect: ReturnType<typeof vi.fn>;
        on: ReturnType<typeof vi.fn>;
        off: ReturnType<typeof vi.fn>;
        invoke: ReturnType<typeof vi.fn>;
        connected: Promise<void>;
        reconnected$: Subject<void>;
    };
    let resolveConnected: () => void;

    const testServer = {
        id: 'server1',
        name: 'Test Server',
        logSources: [
            { name: 'Server', isServer: true },
            { name: 'HC1', isServer: false }
        ],
        status: {
            parsedUptime: '00:00:00',
            stopPhase: StopPhase.None,
            launching: false,
            running: true,
            mission: 'test_mission',
            players: []
        }
    };

    beforeEach(() => {
        mockServersHub = {
            connect: vi.fn(),
            disconnect: vi.fn(),
            on: vi.fn(),
            off: vi.fn(),
            invoke: vi.fn().mockResolvedValue(undefined),
            connected: new Promise<void>((resolve) => {
                resolveConnected = resolve;
            }),
            reconnected$: new Subject<void>()
        };

        TestBed.configureTestingModule({
            providers: [
                ServerLogModalComponent,
                { provide: MatDialogRef, useValue: { close: vi.fn() } },
                { provide: MAT_DIALOG_DATA, useValue: { server: testServer } },
                { provide: GameServersService, useValue: { downloadLog: vi.fn() } },
                { provide: ServersHubService, useValue: mockServersHub },
                { provide: DomSanitizer, useValue: { bypassSecurityTrustHtml: (html: string) => html } }
            ]
        });

        component = TestBed.inject(ServerLogModalComponent);
    });

    it('does not subscribe after the modal is destroyed', async () => {
        component.ngOnInit();
        component.ngOnDestroy();
        resolveConnected();
        await mockServersHub.connected;

        expect(mockServersHub.invoke).not.toHaveBeenCalledWith('SubscribeToLog', 'server1', 'Server');
    });

    it('subscribes to the active source instead of a hardcoded Server name', async () => {
        component.activeSource = 'HC1';
        component.ngOnInit();
        resolveConnected();
        await mockServersHub.connected;

        expect(mockServersHub.invoke).toHaveBeenCalledWith('SubscribeToLog', 'server1', 'HC1');
    });

    it('does not subscribe to the source that was current when connect started after a switch', async () => {
        component.ngOnInit();
        await component.switchSource('HC1');
        resolveConnected();
        await mockServersHub.connected;
        await Promise.resolve();

        const subscribeCalls = mockServersHub.invoke.mock.calls.filter((call) => call[0] === 'SubscribeToLog');
        expect(subscribeCalls).toEqual([['SubscribeToLog', 'server1', 'HC1']]);
    });

    it('drops the previous elementScrolled subscription when the viewport is rebound', () => {
        let live = 0;
        const viewport = () =>
            ({
                elementRef: {
                    nativeElement: {
                        addEventListener: vi.fn(),
                        removeEventListener: vi.fn(),
                        scrollTop: 0,
                        scrollHeight: 0,
                        clientWidth: 100
                    }
                },
                elementScrolled: () =>
                    new Observable(() => {
                        live++;
                        return () => {
                            live--;
                        };
                    }),
                getViewportSize: () => 100,
                scrollToOffset: vi.fn(),
                scrollTo: vi.fn()
            }) as never;

        component.viewport = viewport();
        component.viewport = viewport();

        expect(live).toBe(1);
    });
});
