import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { AccountHubService } from './account-hub.service';
import { HubConnectionFactory } from './hub-connection-factory';

describe('AccountHubService', () => {
    let service: AccountHubService;
    let mockFactory: { connect: ReturnType<typeof vi.fn> };
    let mockHandle: {
        connected: Promise<void>;
        connectionId: string;
        reconnected$: Subject<void>;
        on: ReturnType<typeof vi.fn>;
        off: ReturnType<typeof vi.fn>;
        invoke: ReturnType<typeof vi.fn>;
        disconnect: ReturnType<typeof vi.fn>;
    };

    beforeEach(() => {
        mockHandle = {
            connected: Promise.resolve(),
            connectionId: 'test-id',
            reconnected$: new Subject<void>(),
            on: vi.fn(),
            off: vi.fn(),
            invoke: vi.fn().mockResolvedValue(undefined),
            disconnect: vi.fn()
        };
        mockFactory = {
            connect: vi.fn().mockReturnValue(mockHandle)
        };

        TestBed.configureTestingModule({
            providers: [AccountHubService, { provide: HubConnectionFactory, useValue: mockFactory }]
        });
        service = TestBed.inject(AccountHubService);
    });

    it('connects to account endpoint without userId query parameter', () => {
        service.connect();

        expect(mockFactory.connect).toHaveBeenCalledWith('account');
    });

    it('reuses single handle across repeated connect calls until ref count drops to zero', () => {
        service.connect();
        service.connect();

        expect(mockFactory.connect).toHaveBeenCalledTimes(1);

        service.disconnect();
        expect(mockHandle.disconnect).not.toHaveBeenCalled();

        service.disconnect();
        expect(mockHandle.disconnect).toHaveBeenCalledTimes(1);
    });

    it('forwards on, off, and reconnected$ to the active handle', () => {
        const handler = vi.fn();
        const reconnected = vi.fn();
        service.connect();
        service.reconnected$.subscribe(reconnected);

        service.on('ReceiveAccountUpdate', handler);
        service.off('ReceiveAccountUpdate', handler);
        mockHandle.reconnected$.next();

        expect(mockHandle.on).toHaveBeenCalledWith('ReceiveAccountUpdate', handler);
        expect(mockHandle.off).toHaveBeenCalledWith('ReceiveAccountUpdate', handler);
        expect(reconnected).toHaveBeenCalledTimes(1);
    });

    it('disconnects and completes reconnected$ on destroy', () => {
        let completed = false;
        service.connect();
        service.reconnected$.subscribe({ complete: () => (completed = true) });

        service.ngOnDestroy();

        expect(mockHandle.disconnect).toHaveBeenCalledTimes(1);
        expect(completed).toBe(true);
    });
});
