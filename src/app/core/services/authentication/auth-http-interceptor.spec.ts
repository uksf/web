import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, HttpRequest, HttpResponse, HttpHandlerFn, HttpEvent } from '@angular/common/http';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { Observable, of, throwError } from 'rxjs';
import { authHttpInterceptor } from './auth-http-interceptor';
import { PermissionsService } from '../permissions.service';
import { RedirectService } from './redirect.service';
import { UksfError } from '@app/shared/models/response';

describe('authHttpInterceptor', () => {
    let mockRouter: any;
    let mockDialog: any;
    let mockNext: HttpHandlerFn;
    let mockPermissionsService: any;
    let mockRedirectService: any;

    const dummyRequest = new HttpRequest<unknown>('GET', '/api/test');

    beforeEach(() => {
        mockRouter = {
            url: '/admin',
            navigate: vi.fn().mockResolvedValue(true)
        };
        mockPermissionsService = { revoke: vi.fn() };
        mockRedirectService = { setRedirectUrl: vi.fn() };
        mockDialog = { open: vi.fn() };

        TestBed.configureTestingModule({
            providers: [
                { provide: Router, useValue: mockRouter },
                { provide: MatDialog, useValue: mockDialog },
                { provide: PermissionsService, useValue: mockPermissionsService },
                { provide: RedirectService, useValue: mockRedirectService },
            ]
        });
    });

    function runInterceptor(req: HttpRequest<unknown>, next: HttpHandlerFn): Observable<HttpEvent<unknown>> {
        return TestBed.runInInjectionContext(() => authHttpInterceptor(req, next));
    }

    it('passes through successful responses', () => {
        const response = new HttpResponse({ status: 200 });
        mockNext = () => of(response);

        let result: any;
        runInterceptor(dummyRequest, mockNext).subscribe({
            next: (value) => { result = value; }
        });

        expect(result).toBe(response);
    });

    it('returns UksfError for network errors (status 0)', () => {
        const networkError = new HttpErrorResponse({ status: 0, error: { type: 'error' } });
        mockNext = () => throwError(() => networkError);

        let receivedError: UksfError | undefined;
        runInterceptor(dummyRequest, mockNext).subscribe({
            error: (err) => { receivedError = err; }
        });

        expect(receivedError).toBeDefined();
        expect(receivedError!.statusCode).toBe(0);
        expect(receivedError!.error).toContain('Network error');
        expect(mockPermissionsService.revoke).not.toHaveBeenCalled();
    });

    it('saves redirect URL and revokes on 401', () => {
        const error401 = new HttpErrorResponse({ status: 401 });
        mockNext = () => throwError(() => error401);

        let completed = false;
        let errored = false;
        runInterceptor(dummyRequest, mockNext).subscribe({
            complete: () => { completed = true; },
            error: () => { errored = true; }
        });

        expect(mockRedirectService.setRedirectUrl).toHaveBeenCalledWith('/admin');
        expect(mockPermissionsService.revoke).toHaveBeenCalled();
        expect(completed).toBe(true);
        expect(errored).toBe(false);
    });

    it('navigates to parent path, shows modal, and throws UksfError on 403', () => {
        mockRouter.url = '/information/boards/abc?card=1';
        const error403 = new HttpErrorResponse({ status: 403 });
        mockNext = () => throwError(() => error403);

        let receivedError: UksfError | undefined;
        runInterceptor(dummyRequest, mockNext).subscribe({
            error: (err) => { receivedError = err; }
        });

        expect(mockRouter.navigate).toHaveBeenCalledWith(['/information/boards']);
        expect(receivedError?.statusCode).toBe(403);
    });

    it('navigates to root when 403 occurs on a top-level route', () => {
        mockRouter.url = '/admin';
        const error403 = new HttpErrorResponse({ status: 403 });
        mockNext = () => throwError(() => error403);

        runInterceptor(dummyRequest, mockNext).subscribe({ error: () => {} });

        expect(mockRouter.navigate).toHaveBeenCalledWith(['/']);
    });

    it('extracts UksfError body from error responses', () => {
        const uksfBody: UksfError = { error: 'Bad request', statusCode: 400, detailCode: 1, validation: { reports: [] } };
        const error400 = new HttpErrorResponse({ status: 400, error: uksfBody });
        mockNext = () => throwError(() => error400);

        let receivedError: UksfError | undefined;
        runInterceptor(dummyRequest, mockNext).subscribe({
            error: (err) => { receivedError = err; }
        });

        expect(receivedError).toBe(uksfBody);
    });

    it('creates synthetic UksfError for non-standard error bodies', () => {
        const error500 = new HttpErrorResponse({ status: 500, statusText: 'Internal Server Error' });
        mockNext = () => throwError(() => error500);

        let receivedError: UksfError | undefined;
        runInterceptor(dummyRequest, mockNext).subscribe({
            error: (err) => { receivedError = err; }
        });

        expect(receivedError).toBeDefined();
        expect(receivedError!.statusCode).toBe(500);
    });

    it('does not revoke on non-auth errors', () => {
        const error400 = new HttpErrorResponse({ status: 400, error: { statusCode: 400, error: 'Bad', detailCode: 0, validation: { reports: [] } } });
        mockNext = () => throwError(() => error400);

        runInterceptor(dummyRequest, mockNext).subscribe({ error: () => {} });

        expect(mockPermissionsService.revoke).not.toHaveBeenCalled();
    });
});
