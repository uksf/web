import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { Subject } from 'rxjs';
import { AccountService } from '@app/core/services/account.service';
import { UrlService } from '@app/core/services/url.service';
import { RecruitmentService } from '../../services/recruitment.service';
import { RecruitmentPageComponent } from './recruitment-page.component';

describe('Recruiter availability', () => {
    const account = { id: 'me', settings: { sr1Enabled: false, notificationsEmail: true } };
    let page: RecruitmentPageComponent;
    let response: Subject<{ sr1Enabled: boolean }>;
    const put = vi.fn();

    beforeEach(() => {
        account.settings.sr1Enabled = false;
        response = new Subject();
        put.mockReset().mockReturnValue(response);
        TestBed.configureTestingModule({ providers: [
            RecruitmentPageComponent, RecruitmentService,
            { provide: HttpClient, useValue: { put } },
            { provide: UrlService, useValue: { apiUrl: '/api' } },
            { provide: AccountService, useValue: { account } },
            { provide: Router, useValue: {} },
            { provide: ActivatedRoute, useValue: { snapshot: { queryParams: {}, queryParamMap: convertToParamMap({}) } } }
        ] });
        page = TestBed.inject(RecruitmentPageComponent);
        page.activity = ['me', 'other'].map(id => ({ account: { id, settings: { sr1Enabled: id === 'other' } }, name: id, active: 0, accepted: 0, rejected: 0 }));
    });

    it('writes only the other recruiter’s availability', () => {
        page.setSr1Enabled(page.activity[1]);
        expect(put).toHaveBeenCalledWith('/api/recruitment/recruiters/other/sr1-enabled', { sr1Enabled: true });
        response.next({ sr1Enabled: true });
        expect(account.settings.sr1Enabled).toBe(false);
    });

    it('restores the checkbox and allows another attempt after a failed write', () => {
        page.setSr1Enabled(page.activity[1]);
        expect(page.savingAvailability.has('other')).toBe(true);
        response.error(new Error('offline'));
        expect(page.activity[1].account.settings.sr1Enabled).toBe(false);
        expect(page.savingAvailability.has('other')).toBe(false);
    });

    it('updates both copies of my availability only after confirmation', () => {
        page.setAccountSr1Enabled();
        expect(put).toHaveBeenCalledWith('/api/recruitment/recruiters/me/sr1-enabled', { sr1Enabled: true });
        expect(account.settings.sr1Enabled).toBe(false);
        response.next({ sr1Enabled: true });
        expect(page.activity[0].account.settings).toEqual({ sr1Enabled: true });
        expect(account.settings).toEqual({ sr1Enabled: true, notificationsEmail: true });
    });
});
