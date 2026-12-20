import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, Subject } from 'rxjs';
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

describe('PermissionsService hub reuse', () => {
    let service: PermissionsService;
    let mockAccountHub: {
        connect: ReturnType<typeof vi.fn>;
        disconnect: ReturnType<typeof vi.fn>;
        on: ReturnType<typeof vi.fn>;
        off: ReturnType<typeof vi.fn>;
        reconnected$: Subject<void>;
    };

    beforeEach(() => {
        const account = { id: 'u1', membershipState: MembershipState.MEMBER } as Account;
        mockAccountHub = {
            connect: vi.fn(),
            disconnect: vi.fn(),
            on: vi.fn(),
            off: vi.fn(),
            reconnected$: new Subject<void>()
        };

        TestBed.configureTestingModule({
            providers: [
                PermissionsService,
                {
                    provide: NgxPermissionsService,
                    useValue: {
                        getPermissions: vi.fn().mockReturnValue({}),
                        flushPermissions: vi.fn(),
                        addPermission: vi.fn(),
                        hasPermission: vi.fn().mockResolvedValue(true)
                    }
                },
                {
                    provide: SessionService,
                    useValue: {
                        hasToken: vi.fn().mockReturnValue(true),
                        setSessionToken: vi.fn(),
                        getSessionToken: vi.fn().mockReturnValue('token'),
                        removeTokens: vi.fn()
                    }
                },
                {
                    provide: AccountService,
                    useValue: {
                        account,
                        accountChange$: new Subject<Account>(),
                        getAccount: vi.fn().mockReturnValue(of(account)),
                        clear: vi.fn()
                    }
                },
                { provide: AccountHubService, useValue: mockAccountHub },
                { provide: Router, useValue: { navigate: vi.fn().mockResolvedValue(true) } },
                { provide: AuthenticationService, useValue: { refresh: vi.fn().mockReturnValue(of({ token: 't' })), logout: vi.fn() } },
                {
                    provide: JwtHelperService,
                    useValue: {
                        decodeToken: vi.fn().mockReturnValue({
                            'http://schemas.microsoft.com/ws/2008/06/identity/claims/role': ['MEMBER']
                        })
                    }
                },
                { provide: AppSettingsService, useValue: { appSetting: vi.fn().mockReturnValue('Production') } },
                { provide: LoggingService, useValue: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }
            ]
        });
        service = TestBed.inject(PermissionsService);
    });

    it('does not tear down or reconnect account hub on subsequent refresh calls', async () => {
        await service.refresh();
        expect(mockAccountHub.connect).toHaveBeenCalledTimes(1);
        expect(mockAccountHub.disconnect).toHaveBeenCalledTimes(1);

        await service.refresh();
        expect(mockAccountHub.connect).toHaveBeenCalledTimes(1);
        expect(mockAccountHub.disconnect).toHaveBeenCalledTimes(1);
    });
});
