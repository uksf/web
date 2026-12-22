import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { UrlService } from '@app/core/services/url.service';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GameServersService } from './game-servers.service';

describe('GameServersService killServer request', () => {
    let service: GameServersService;
    let http: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting(), GameServersService, { provide: UrlService, useValue: { apiUrl: 'http://localhost:5500' } }]
        });
        service = TestBed.inject(GameServersService);
        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => http.verify());

    it('sends JSON null when the dialog saw no process', () => {
        service.killServer('server1', true, null).subscribe();

        const { request } = http.expectOne('http://localhost:5500/gameservers/server1/kill?confirmDataLoss=true');
        expect(request.method).toBe('POST');
        expect(request.serializeBody()).toBe('null');
        expect(request.headers.get('Content-Type')).toBe('application/json');
    });

    it('sends the process the dialog saw as a JSON object', () => {
        service.killServer('server2', false, { processId: 111, startedAt: '2026-01-02T03:04:05.000Z', bootId: 'boot-seen', startTicks: 10 }).subscribe();

        const { request } = http.expectOne('http://localhost:5500/gameservers/server2/kill?confirmDataLoss=false');
        expect(request.method).toBe('POST');
        expect(request.serializeBody()).toBe('{"processId":111,"startedAt":"2026-01-02T03:04:05.000Z","bootId":"boot-seen","startTicks":10}');
        expect(request.headers.get('Content-Type')).toBe('application/json');
    });
});
