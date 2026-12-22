import 'zone.js';
import { readFileSync } from 'node:fs';
import { AsyncPipe, NgClass } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA, provideZoneChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';
import { JSDOM } from 'jsdom';
import { Subject } from 'rxjs';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { authHttpInterceptor } from '@app/core/services/authentication/auth-http-interceptor';
import { PermissionsService } from '@app/core/services/permissions.service';
import { UrlService } from '@app/core/services/url.service';
import { ConfirmationModalComponent } from '@app/shared/modals/confirmation-modal/confirmation-modal.component';
import { MessageModalComponent } from '@app/shared/modals/message-modal/message-modal.component';
import { DisplayName } from '@app/shared/pipes/displayName.pipe';
import { GameServer, StopPhase } from '../../models/game-server';
import { ServersHubService } from '../../services/servers-hub.service';
import { OperationsServersComponent } from './operations-servers.component';
import { makeServer } from './operations-servers.spec-setup';

const apiUrl = 'http://localhost:5500';
const stopAllUrl = `${apiUrl}/gameservers/stopall`;

const loadedServer = (name: string, status: Partial<GameServer['status']> = {}): GameServer =>
    makeServer({ id: name.toLowerCase(), name, status: { ...makeServer().status, currentMissionSessionId: `session-${name}`, ...status } }) as GameServer;

describe('OperationsServersComponent stop all', () => {
    let fixture: ComponentFixture<OperationsServersComponent>;
    let http: HttpTestingController;
    let dialogClosed$: Subject<boolean>;
    const dialog = { open: vi.fn() };
    const permissions = { hasPermission: vi.fn() };

    beforeAll(() => {
        const { window } = new JSDOM();
        vi.stubGlobal('window', window);
        vi.stubGlobal('document', window.document);
        vi.stubGlobal('Node', window.Node);
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
    });

    afterAll(() => {
        vi.unstubAllGlobals();
    });

    beforeEach(() => {
        dialogClosed$ = new Subject<boolean>();
        dialog.open.mockReset().mockReturnValue({ afterClosed: () => dialogClosed$ });
        permissions.hasPermission.mockReset().mockReturnValue(false);
        TestBed.configureTestingModule({
            providers: [
                provideZoneChangeDetection({ eventCoalescing: true }),
                provideHttpClient(withInterceptors([authHttpInterceptor])),
                provideHttpClientTesting(),
                { provide: UrlService, useValue: { apiUrl } },
                { provide: MatDialog, useValue: dialog },
                { provide: Router, useValue: { url: '/operations/servers', navigate: () => new Promise<boolean>(() => {}) } },
                { provide: PermissionsService, useValue: permissions },
                { provide: ServersHubService, useValue: { connect: vi.fn(), disconnect: vi.fn(), on: vi.fn(), off: vi.fn(), reconnected$: new Subject<void>() } },
                { provide: ActivatedRoute, useValue: { snapshot: { queryParams: {} } } }
            ]
        });
        TestBed.overrideComponent(OperationsServersComponent, {
            set: {
                template: readFileSync('src/app/features/operations/components/operations-servers/operations-servers.component.html', 'utf8'),
                templateUrl: undefined,
                styleUrls: [],
                imports: [NgClass, AsyncPipe, DisplayName],
                schemas: [NO_ERRORS_SCHEMA]
            }
        });
        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        fixture.destroy();
        http.verify();
    });

    function openPage(servers: GameServer[], controlDisabled = false): void {
        fixture = TestBed.createComponent(OperationsServersComponent);
        fixture.detectChanges();
        http.expectOne(`${apiUrl}/gameservers`).flush({ servers, instanceCount: servers.length, missions: [] });
        http.expectOne(`${apiUrl}/gameservers/disabled`).flush(controlDisabled);
        fixture.detectChanges();
    }

    function button(label: string): HTMLButtonElement | undefined {
        const buttons: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('button'));
        return buttons.find((element) => element.textContent.trim() === label);
    }

    function clickStopAll(): void {
        button('Stop all').click();
        fixture.detectChanges();
    }

    function answer(confirmed: boolean): void {
        dialogClosed$.next(confirmed);
        fixture.detectChanges();
    }

    const messages = () => dialog.open.mock.calls.filter(([modal]) => modal === MessageModalComponent).map(([, config]) => config.data.message);

    it('shows the button beside Upload Mission when one server runs a loaded mission', () => {
        openPage([loadedServer('Main'), loadedServer('Training', { running: false })]);

        expect(button('Stop all').nextElementSibling).toBe(button('Upload Mission'));
        expect(button('Stop all').disabled).toBe(false);
    });

    it.each([
        ['is not running', { running: false }],
        ['has no mission loaded', { currentMissionSessionId: null }],
        ['is already stopping', { stopPhase: StopPhase.Saving }]
    ])('hides the button when the only server %s', (_, status) => {
        openPage([loadedServer('Main', status)]);

        expect(button('Upload Mission')).toBeDefined();
        expect(button('Stop all')).toBeUndefined();
    });

    it('disables the button for a non-admin while server control is disabled', () => {
        openPage([loadedServer('Main')], true);

        expect(button('Stop all').disabled).toBe(true);
    });

    it('keeps the button enabled for an admin while server control is disabled', () => {
        permissions.hasPermission.mockReturnValue(true);
        openPage([loadedServer('Main')], true);

        expect(button('Stop all').disabled).toBe(false);
    });

    it('names only the servers that will stop and counts their players', () => {
        openPage([
            loadedServer('Main', { players: ['a', 'b'] }),
            loadedServer('Training', { players: ['c'] }),
            loadedServer('Event'),
            loadedServer('Idle', { currentMissionSessionId: null })
        ]);
        clickStopAll();

        expect(dialog.open.mock.calls).toEqual([
            [ConfirmationModalComponent, { data: { message: 'Are you sure you want to stop these servers?\n\nMain (2 players)\nTraining (1 player)\nEvent' } }]
        ]);
        http.expectNone(stopAllUrl);
    });

    it('sends nothing when the confirmation is cancelled', () => {
        openPage([loadedServer('Main')]);
        clickStopAll();
        answer(false);

        expect(dialog.open).toHaveBeenCalledTimes(1);
        http.expectNone(stopAllUrl);
        expect(button('Stop all').disabled).toBe(false);
    });

    it('posts the exact confirmation and shows nothing more when every server stopped', () => {
        openPage([loadedServer('Main')]);
        clickStopAll();
        answer(true);

        const request = http.expectOne(stopAllUrl);
        expect(request.request.method).toBe('POST');
        expect(request.request.serializeBody()).toBe('{"confirm":true}');
        request.flush({ stopped: [{ id: 'main', name: 'Main' }], notStopped: [] });
        expect(messages()).toEqual([]);
    });

    it('sends no second request while one is in progress and allows another after the reply', () => {
        openPage([loadedServer('Main')]);
        clickStopAll();
        answer(true);
        const request = http.expectOne(stopAllUrl);

        expect(button('Stop all').disabled).toBe(true);
        clickStopAll();
        answer(true);
        expect(dialog.open).toHaveBeenCalledTimes(1);
        http.expectNone(stopAllUrl);

        request.flush({ stopped: [{ id: 'main', name: 'Main' }], notStopped: [] });
        fixture.detectChanges();
        expect(button('Stop all').disabled).toBe(false);
    });

    it('lists each server that was not stopped with its reason', () => {
        openPage([loadedServer('Main'), loadedServer('Training'), loadedServer('Event')]);
        clickStopAll();
        answer(true);
        http.expectOne(stopAllUrl).flush({
            stopped: [{ id: 'main', name: 'Main' }],
            notStopped: [
                { id: 'training', name: 'Training', reason: 'The server is still launching.' },
                { id: 'event', name: 'Event', reason: 'The server no longer exists.' }
            ]
        });

        expect(messages()).toEqual(['These servers were not stopped:\n\nTraining: The server is still launching.\nEvent: The server no longer exists.']);
    });

    it('names a server that stopped although the confirmation did not name it', () => {
        openPage([loadedServer('Main'), loadedServer('Training', { currentMissionSessionId: null })]);
        clickStopAll();
        answer(true);
        http.expectOne(stopAllUrl).flush({
            stopped: [
                { id: 'main', name: 'Main' },
                { id: 'training', name: 'Training' }
            ],
            notStopped: [{ id: 'event', name: 'Event', reason: 'The server is still launching.' }]
        });

        expect(messages()).toEqual(['These servers were also stopped:\n\nTraining\n\nThese servers were not stopped:\n\nEvent: The server is still launching.']);
    });

    it('says that no server was stopped when both lists are empty', () => {
        openPage([loadedServer('Main')]);
        clickStopAll();
        answer(true);
        http.expectOne(stopAllUrl).flush({ stopped: [], notStopped: [] });

        expect(messages()).toEqual(['No server was stopped']);
    });

    it('shows the API reason and enables the button again when an admin disabled control meanwhile', () => {
        openPage([loadedServer('Main')]);
        clickStopAll();
        answer(true);
        http.expectOne(stopAllUrl).flush(
            { statusCode: 403, error: 'Server control has been disabled by an admin', detailCode: 0, validation: null },
            { status: 403, statusText: 'Forbidden' }
        );
        fixture.detectChanges();

        expect(messages()).toEqual(['Server control has been disabled by an admin']);
        expect(button('Stop all').disabled).toBe(false);
    });
});
