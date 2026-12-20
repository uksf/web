import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { SignalRService, ConnectionContainer } from './signalr.service';
import { UrlService } from './url.service';
import { SessionService } from './authentication/session.service';

const mockConnection = {
    state: 'Disconnected',
    connectionId: 'conn-1',
    start: vi.fn(),
    stop: vi.fn(),
    on: vi.fn(),
    off: vi.fn(),
    onreconnected: vi.fn(),
    onclose: vi.fn()
};

vi.mock('@microsoft/signalr', async () => {
    const actual = await vi.importActual<typeof import('@microsoft/signalr')>('@microsoft/signalr');
    return {
        ...actual,
        HubConnectionBuilder: vi.fn().mockImplementation(function () {
            return {
                withUrl: vi.fn().mockReturnThis(),
                withAutomaticReconnect: vi.fn().mockReturnThis(),
                build: vi.fn().mockReturnValue(mockConnection)
            };
        })
    };
});

describe('SignalRService', () => {
    let service: SignalRService;
    let oncloseHandler: (() => void) | undefined;

    beforeEach(() => {
        vi.useFakeTimers();
        oncloseHandler = undefined;
        mockConnection.state = 'Disconnected';
        mockConnection.start.mockReset().mockResolvedValue(undefined);
        mockConnection.stop.mockReset().mockImplementation(() => {
            oncloseHandler?.();
            return Promise.resolve();
        });
        mockConnection.onreconnected.mockReset();
        mockConnection.onclose.mockReset().mockImplementation((handler: () => void) => {
            oncloseHandler = handler;
        });

        TestBed.configureTestingModule({
            providers: [
                SignalRService,
                { provide: UrlService, useValue: { apiUrl: 'http://localhost:5500' } },
                { provide: SessionService, useValue: { getSessionToken: vi.fn().mockReturnValue('mock-token') } }
            ]
        });
        service = TestBed.inject(SignalRService);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('connects and registers onclose handler', async () => {
        const container = service.connect('test');
        await vi.runOnlyPendingTimersAsync();
        await container.connected;

        expect(mockConnection.start).toHaveBeenCalledTimes(1);
        expect(mockConnection.onclose).toHaveBeenCalledTimes(1);

        container.dispose();
    });

    it('does not reconnect when onclose fires after dispose', async () => {
        const container = service.connect('test');
        await vi.runOnlyPendingTimersAsync();
        await container.connected;

        mockConnection.start.mockClear();
        container.dispose();
        container.connection.stop();

        await vi.advanceTimersByTimeAsync(15000);

        expect(container.reconnectIntervalId).toBeUndefined();
        expect(mockConnection.start).not.toHaveBeenCalled();
    });

    it('does not reschedule initial start retries after dispose', async () => {
        let rejectStart!: (reason?: unknown) => void;
        mockConnection.start.mockImplementation(
            () =>
                new Promise<void>((_resolve, reject) => {
                    rejectStart = reject;
                })
        );

        const container = service.connect('test');
        await vi.advanceTimersByTimeAsync(0);
        expect(mockConnection.start).toHaveBeenCalledTimes(1);

        container.dispose();
        rejectStart(new Error('failed'));
        await container.connected;
        await vi.advanceTimersByTimeAsync(15000);

        expect(container.connectTimeoutId).toBeUndefined();
        expect(mockConnection.start).toHaveBeenCalledTimes(1);
    });

    it('retries via reconnect interval when onclose fires while active', async () => {
        const container = service.connect('test');
        await vi.runOnlyPendingTimersAsync();
        await container.connected;

        mockConnection.start.mockClear();
        mockConnection.start.mockResolvedValueOnce(undefined);
        oncloseHandler?.();

        await vi.advanceTimersByTimeAsync(5000);

        expect(mockConnection.start).toHaveBeenCalledTimes(1);
        container.dispose();
    });

    describe('ConnectionContainer', () => {
        it('stores connection and reconnect event', () => {
            const conn = { stop: vi.fn() } as any;
            const event = { complete: vi.fn() } as any;
            const container = new ConnectionContainer(conn, event);

            expect(container.connection).toBe(conn);
            expect(container.reconnectEvent).toBe(event);
            expect(container.disposed).toBe(false);
        });

        it('marks disposed, clears timers, and completes reconnectEvent on dispose', () => {
            const conn = { stop: vi.fn() } as any;
            const event = { complete: vi.fn() } as any;
            const container = new ConnectionContainer(conn, event);
            container.reconnectIntervalId = setInterval(() => {}, 5000);
            container.connectTimeoutId = setTimeout(() => {}, 5000);

            container.dispose();

            expect(container.disposed).toBe(true);
            expect(container.reconnectIntervalId).toBeUndefined();
            expect(container.connectTimeoutId).toBeUndefined();
            expect(event.complete).toHaveBeenCalledTimes(1);
        });
    });
});
