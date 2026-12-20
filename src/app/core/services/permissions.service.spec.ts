import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { NgxPermissionsService } from 'ngx-permissions';
import { JwtHelperService } from '@auth0/angular-jwt';
import { PermissionsService } from './permissions.service';
import { SessionService } from './authentication/session.service';
import { AccountService } from './account.service';
import { AccountHubService } from './account-hub.service';
import { AuthenticationService } from './authentication/authentication.service';
import { AppSettingsService } from './app-settings.service';
import { LoggingService } from './logging.service';
import { Account } from '@app/shared/models/account';

describe('PermissionsService', () => {
    let service: PermissionsService;
    let mockNgxPermissionsService: any;
    let mockAccountHub: any;
    let mockRouter: any;
    let mockAuthenticationService: any;

    beforeEach(() => {
        const permissions: Record<string, any> = {};
        mockNgxPermissionsService = {
            getPermissions: vi.fn().mockReturnValue(permissions),
            flushPermissions: vi.fn(),
            addPermission: vi.fn().mockImplementation((perm: string) => {
                permissions[perm] = { name: perm };
            }),
            hasPermission: vi.fn().mockResolvedValue(true)
        };
        mockAccountHub = {
            connect: vi.fn(),
            disconnect: vi.fn(),
            on: vi.fn(),
            off: vi.fn(),
            reconnected$: new Subject<void>().asObservable()
        };
        mockRouter = { navigate: vi.fn().mockResolvedValue(true) };
        mockAuthenticationService = { refresh: vi.fn(), logout: vi.fn() };

        TestBed.configureTestingModule({
            providers: [
                PermissionsService,
                { provide: NgxPermissionsService, useValue: mockNgxPermissionsService },
                {
                    provide: SessionService,
                    useValue: {
                        hasStorageToken: vi.fn().mockReturnValue(false),
                        hasToken: vi.fn().mockReturnValue(false),
                        setSessionToken: vi.fn(),
                        getSessionToken: vi.fn().mockReturnValue('mock-token'),
                        removeTokens: vi.fn()
                    }
                },
                {
                    provide: AccountService,
                    useValue: {
                        account: undefined as Account | undefined,
                        accountChange$: new Subject<Account>(),
                        getAccount: vi.fn(),
                        clear: vi.fn()
                    }
                },
                { provide: AccountHubService, useValue: mockAccountHub },
                { provide: Router, useValue: mockRouter },
                { provide: AuthenticationService, useValue: mockAuthenticationService },
                { provide: JwtHelperService, useValue: { decodeToken: vi.fn().mockReturnValue({}) } },
                { provide: AppSettingsService, useValue: { appSetting: vi.fn().mockReturnValue('Production') } },
                { provide: LoggingService, useValue: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }
            ]
        });
        service = TestBed.inject(PermissionsService);
    });

    describe('hasPermission', () => {
        it('returns true when permission exists', () => {
            mockNgxPermissionsService.getPermissions.mockReturnValue({ ADMIN: { name: 'ADMIN' } });
            expect(service.hasPermission('ADMIN')).toBe(true);
        });

        it('returns false when permission does not exist', () => {
            mockNgxPermissionsService.getPermissions.mockReturnValue({});
            expect(service.hasPermission('ADMIN')).toBe(false);
        });
    });

    describe('hasAnyPermissionOf', () => {
        it('returns true when at least one permission exists', () => {
            mockNgxPermissionsService.getPermissions.mockReturnValue({ MEMBER: { name: 'MEMBER' } });
            expect(service.hasAnyPermissionOf(['ADMIN', 'MEMBER'])).toBe(true);
        });

        it('returns false when no permissions exist', () => {
            mockNgxPermissionsService.getPermissions.mockReturnValue({});
            expect(service.hasAnyPermissionOf(['ADMIN', 'MEMBER'])).toBe(false);
        });
    });

    describe('connect', () => {
        it('connects to AccountHubService', () => {
            service.connect();
            expect(mockAccountHub.connect).toHaveBeenCalled();
            expect(mockAccountHub.on).toHaveBeenCalledWith('ReceiveAccountUpdate', expect.any(Function));
        });

        it('disconnects previous connection before reconnecting', () => {
            service.connect();
            service.connect();
            expect(mockAccountHub.disconnect).toHaveBeenCalledTimes(2);
            expect(mockAccountHub.connect).toHaveBeenCalledTimes(2);
        });

        it('does not leak reconnected$ subscriptions across connect cycles', () => {
            const reconnected$ = new Subject<void>();
            mockAccountHub.reconnected$ = reconnected$.asObservable();
            service.connect();

            const reconnected2$ = new Subject<void>();
            mockAccountHub.reconnected$ = reconnected2$.asObservable();
            service.connect();

            const refreshSpy = vi.spyOn(service, 'refresh');
            reconnected$.next();
            expect(refreshSpy).not.toHaveBeenCalled();
        });
    });

    describe('disconnect', () => {
        it('disconnects AccountHubService', () => {
            service.connect();
            service.disconnect();
            expect(mockAccountHub.off).toHaveBeenCalledWith('ReceiveAccountUpdate', expect.any(Function));
            expect(mockAccountHub.disconnect).toHaveBeenCalled();
        });

        it('is safe to call when no connection exists', () => {
            expect(() => service.disconnect()).not.toThrow();
        });
    });

    describe('revoke', () => {
        it('does nothing when already unlogged', () => {
            mockNgxPermissionsService.getPermissions.mockReturnValue({ UNLOGGED: { name: 'UNLOGGED' } });
            service.revoke();
            expect(mockAuthenticationService.logout).not.toHaveBeenCalled();
        });

        it('disconnects hub, sets unlogged, logs out, and navigates to login', () => {
            mockNgxPermissionsService.getPermissions.mockReturnValue({ MEMBER: { name: 'MEMBER' } });
            service.connect();
            service.revoke();
            expect(mockAccountHub.disconnect).toHaveBeenCalled();
            expect(mockNgxPermissionsService.flushPermissions).toHaveBeenCalled();
            expect(mockNgxPermissionsService.addPermission).toHaveBeenCalledWith('UNLOGGED');
            expect(mockAuthenticationService.logout).toHaveBeenCalled();
            expect(mockRouter.navigate).toHaveBeenCalledWith(['/login']);
        });
    });
});
