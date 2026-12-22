import { HttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { of, Subject } from 'rxjs';
import { afterEach, expect, it, vi } from 'vitest';
import { ApplicationCommunicationsComponent } from '@app/features/application/components/application-communications/application-communications.component';
import { ProfilePageComponent } from '@app/features/profile/components/profile-page/profile-page.component';
import { ProfileService } from '@app/features/profile/services/profile.service';
import { MembershipState } from '@app/shared/models/account';
import { MembersService } from '@app/shared/services/members.service';
import { AccountService } from './account.service';
import { SessionService } from './authentication/session.service';
import { PermissionsService } from './permissions.service';
import { UrlService } from './url.service';

const origin = 'https://new.uk-sf.co.uk';
const apiUrl = 'https://api.uk-sf.co.uk';
const challenge = `${apiUrl}/steamconnection/challenge/example`;

afterEach(() => vi.unstubAllGlobals());

for (const entry of ['Application', 'Profile', 'Account prompt']) {
    it.each([true, false])(`${entry} starts Steam only after confirmation (confirmed: %s)`, confirmed => {
        const closed = new Subject<boolean>();
        const open = vi.fn(() => ({ afterClosed: () => closed }));
        const post = vi.fn(() => of({ url: challenge }));
        const get = vi.fn(() => of({ membershipState: MembershipState.MEMBER, teamspeakIdentities: [1] }));
        const assign = vi.fn();
        const href = `${origin}/home`;
        vi.stubGlobal('window', { location: { origin, href, assign } });
        TestBed.configureTestingModule({ providers: [
            AccountService,
            { provide: HttpClient, useValue: { get, post } },
            { provide: MatDialog, useValue: { open, openDialogs: [] } },
            { provide: UrlService, useValue: { apiUrl } },
            { provide: SessionService, useValue: { hasToken: () => true } },
            { provide: PermissionsService, useValue: { hasPermission: () => false } },
            ...[ProfileService, MembersService, Router, ActivatedRoute].map(provide => ({ provide, useValue: {} }))
        ] });
        if (entry === 'Application') TestBed.runInInjectionContext(() => new ApplicationCommunicationsComponent()).connectSteam();
        if (entry === 'Profile') TestBed.runInInjectionContext(() => new ProfilePageComponent()).connectSteam();
        if (entry === 'Account prompt') TestBed.inject(AccountService).getAccount()?.subscribe();

        expect(open).toHaveBeenCalledTimes(1);
        expect(post).not.toHaveBeenCalled();
        expect(assign).not.toHaveBeenCalled();
        closed.next(confirmed);
        expect(window.location.href).toBe(href);
        expect(post).toHaveBeenCalledTimes(confirmed ? 1 : 0);
        expect(assign).toHaveBeenCalledTimes(confirmed ? 1 : 0);
        if (confirmed) {
            expect(post).toHaveBeenCalledWith(`${apiUrl}/steamconnection/start`, { returnOrigin: origin, application: entry === 'Application' }, { withCredentials: true });
            expect(assign).toHaveBeenCalledWith(challenge);
        }
    });
}
