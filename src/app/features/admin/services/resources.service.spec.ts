import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { of, Subject } from 'rxjs';
import { UrlService } from '@app/core/services/url.service';
import { HubConnectionFactory } from '@app/core/services/hub-connection-factory';
import { ResourcesHubService, ResourcesService } from './resources.service';

describe('ResourcesService', () => {
    let service: ResourcesService;
    let http: { get: ReturnType<typeof vi.fn> };

    beforeEach(() => {
        http = { get: vi.fn().mockReturnValue(of(null)) };
        TestBed.configureTestingModule({
            providers: [ResourcesService, { provide: HttpClient, useValue: http }, { provide: UrlService, useValue: { apiUrl: 'http://api' } }]
        });
        service = TestBed.inject(ResourcesService);
    });

    it('asks for history with a UTC range', () => {
        service.getHistory(new Date('2026-12-03T19:00:00Z'), new Date('2026-12-03T20:00:00Z')).subscribe();

        const [url, options] = http.get.mock.calls[0];
        expect(url).toBe('http://api/resources/history');
        expect(options.params.toString()).toBe('from=2026-12-03T19:00:00.000Z&to=2026-12-03T20:00:00.000Z');
    });

    it('asks for the sample nearest a time', () => {
        service.getSample(new Date('2026-12-03T19:30:00Z')).subscribe();

        const [url, options] = http.get.mock.calls[0];
        expect(url).toBe('http://api/resources/sample');
        expect(options.params.get('at')).toBe('2026-12-03T19:30:00.000Z');
    });
});

describe('ResourcesHubService', () => {
    it('connects to the resources endpoint', () => {
        const factory = {
            connect: vi.fn().mockReturnValue({
                connected: Promise.resolve(),
                connectionId: 'id',
                reconnected$: new Subject<void>().asObservable(),
                on: vi.fn(),
                off: vi.fn(),
                invoke: vi.fn(),
                disconnect: vi.fn()
            })
        };
        TestBed.configureTestingModule({ providers: [{ provide: HubConnectionFactory, useValue: factory }] });

        TestBed.inject(ResourcesHubService).connect();

        expect(factory.connect).toHaveBeenCalledWith('resources');
    });
});
