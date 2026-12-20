import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { NgxPermissionsService } from 'ngx-permissions';
import { JwtHelperService } from '@auth0/angular-jwt';
import { PermissionsService } from './permissions.service';
import { SessionService } from './authentication/session.service';
import { AccountService } from './account.service';
import { AccountHubService } from './account-hub.service';
import { AuthenticationService } from './authentication/authentication.service';
import { AppSettingsService } from './app-settings.service';
import { LoggingService } from './logging.service';
import { Account, MembershipState } from '@app/shared/models/account';

describe('PermissionsService refresh', () => {
    let service: PermissionsService;
    let mockNgxPermissionsService: any;
    let mockSessionService: any;
    let mockAccountService: any;
    let mockAccountHub: any;
    let mockRouter: any;
    let mockAuthenticationService: any;
    let mockJwtHelperService: any;

    const memberAccount = { id: 'test-id', membershipState: MembershipState.MEMBER } as Account;
    const roleToken = { 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role': [] };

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
        mockSessionService = {
            hasStorageToken: vi.fn().mockReturnValue(false),
            hasToken: vi.fn().mockReturnValue(true),
            setSessionToken: vi.fn(),
            getSessionToken: vi.fn().mockReturnValue('mock-token'),
            removeTokens: vi.fn()
        };
        mockAccountService = {
            account: memberAccount,
            accountChange$: new Subject<Account>(),
            getAccount: vi.fn().mockReturnValue(of(memberAccount)),
            clear: vi.fn()
        };
        mockAccountHub = {
            connect: vi.fn(),
            disconnect: vi.fn(),
            on: vi.fn(),
            off: vi.fn(),
            reconnected$: new Subject<void>()
        };
        mockRouter = { navigate: vi.fn().mockResolvedValue(true) };
        mockAuthenticationService = {
            refresh: vi.fn().mockReturnValue(of({ token: 'new-token' })),
            logout: vi.fn()
        };
        mockJwtHelperService = { decodeToken: vi.fn().mockReturnValue(roleToken) };

        TestBed.configureTestingModule({
            providers: [
                PermissionsService,
                { provide: NgxPermissionsService, useValue: mockNgxPermissionsService },
                { provide: SessionService, useValue: mockSessionService },
                { provide: AccountService, useValue: mockAccountService },
                { provide: AccountHubService, useValue: mockAccountHub },
                { provide: Router, useValue: mockRouter },
                { provide: AuthenticationService, useValue: mockAuthenticationService },
                { provide: JwtHelperService, useValue: mockJwtHelperService },
                { provide: AppSettingsService, useValue: { appSetting: vi.fn().mockReturnValue('Production') } },
                { provide: LoggingService, useValue: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }
            ]
        });
        service = TestBed.inject(PermissionsService);
    });

    it('sets unlogged when no token exists in either storage', async () => {
        mockSessionService.hasToken.mockReturnValue(false);
        await service.refresh();
        expect(mockNgxPermissionsService.flushPermissions).toHaveBeenCalled();
        expect(mockNgxPermissionsService.addPermission).toHaveBeenCalledWith('UNLOGGED');
    });

    it('refreshes token and fetches account on success', async () => {
        await service.refresh();
        expect(mockSessionService.setSessionToken).toHaveBeenCalled();
        expect(mockAuthenticationService.refresh).toHaveBeenCalled();
        expect(mockAccountService.getAccount).toHaveBeenCalled();
        expect(mockNgxPermissionsService.addPermission).toHaveBeenCalledWith('MEMBER');
    });

    it('does not tear down or reconnect account hub on subsequent refresh calls', async () => {
        await service.refresh();
        expect(mockAccountHub.connect).toHaveBeenCalledTimes(1);
        expect(mockAccountHub.disconnect).toHaveBeenCalledTimes(1);

        await service.refresh();
        expect(mockAccountHub.connect).toHaveBeenCalledTimes(1);
        expect(mockAccountHub.disconnect).toHaveBeenCalledTimes(1);
    });

    it('reconnects the account hub when refresh returns a different account', async () => {
        const accountA = { id: 'account-a', membershipState: MembershipState.MEMBER } as Account;
        const accountB = { id: 'account-b', membershipState: MembershipState.MEMBER } as Account;

        mockAccountService.getAccount.mockReturnValue(of(accountA));
        await service.refresh();
        expect(mockAccountHub.connect).toHaveBeenCalledTimes(1);

        mockAccountService.getAccount.mockReturnValue(of(accountB));
        await service.refresh();
        expect(mockAccountHub.connect).toHaveBeenCalledTimes(2);
        expect(mockAccountHub.disconnect).toHaveBeenCalledTimes(2);

        await service.refresh();
        expect(mockAccountHub.connect).toHaveBeenCalledTimes(2);

        mockAccountService.getAccount.mockReturnValue(of(accountA));
        await service.refresh();
        expect(mockAccountHub.connect).toHaveBeenCalledTimes(3);
    });

    it('redirects to login when interceptor revokes tokens during refresh', async () => {
        mockAuthenticationService.refresh.mockReturnValue(throwError(() => new Error('EmptyError')));
        mockSessionService.hasToken.mockReturnValueOnce(true).mockReturnValueOnce(false);
        await service.refresh();
        expect(mockRouter.navigate).toHaveBeenCalledWith(['/login']);
        expect(mockNgxPermissionsService.addPermission).toHaveBeenCalledWith('UNLOGGED');
    });

    it('tolerates transient token refresh error and still fetches account', async () => {
        mockAuthenticationService.refresh.mockReturnValue(throwError(() => ({ statusCode: 500 })));
        await service.refresh();
        expect(mockSessionService.removeTokens).not.toHaveBeenCalled();
        expect(mockRouter.navigate).not.toHaveBeenCalled();
        expect(mockAccountService.getAccount).toHaveBeenCalled();
        expect(mockNgxPermissionsService.addPermission).toHaveBeenCalledWith('MEMBER');
    });

    it('preserves session when account fetch fails with transient error and token exists', async () => {
        mockAccountService.getAccount.mockReturnValue(throwError(() => ({ statusCode: 500 })));
        await service.refresh();
        expect(mockSessionService.removeTokens).not.toHaveBeenCalled();
        expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    it('redirects to login when account fetch fails and interceptor revoked tokens', async () => {
        mockAccountService.getAccount.mockReturnValue(throwError(() => ({ statusCode: 401 })));
        mockSessionService.hasToken.mockReturnValueOnce(true).mockReturnValueOnce(false);
        await service.refresh();
        expect(mockRouter.navigate).toHaveBeenCalledWith(['/login']);
        expect(mockNgxPermissionsService.addPermission).toHaveBeenCalledWith('UNLOGGED');
    });

    it('does not redirect to login on network error during refresh or account fetch', async () => {
        mockAuthenticationService.refresh.mockReturnValue(throwError(() => ({ statusCode: 0 })));
        await service.refresh();
        expect(mockRouter.navigate).not.toHaveBeenCalled();
        expect(mockNgxPermissionsService.addPermission).not.toHaveBeenCalledWith('UNLOGGED');

        mockAuthenticationService.refresh.mockReturnValue(of({ token: 'new-token' }));
        mockAccountService.getAccount.mockReturnValue(throwError(() => ({ statusCode: 0 })));
        await service.refresh();
        expect(mockRouter.navigate).not.toHaveBeenCalled();
        expect(mockNgxPermissionsService.addPermission).not.toHaveBeenCalledWith('UNLOGGED');
    });

    it('sets unlogged when getAccount returns null', async () => {
        mockAccountService.getAccount.mockReturnValue(null);
        await service.refresh();
        expect(mockNgxPermissionsService.addPermission).toHaveBeenCalledWith('UNLOGGED');
    });

    it('returns shared Promise for concurrent callers and allows new refresh after completion', async () => {
        const promise1 = service.refresh();
        const promise2 = service.refresh();
        expect(promise1).toBe(promise2);
        await Promise.all([promise1, promise2]);
        expect(mockAuthenticationService.refresh).toHaveBeenCalledTimes(1);

        await service.refresh();
        expect(mockAuthenticationService.refresh).toHaveBeenCalledTimes(2);
    });
});
