import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { authHttpInterceptor } from '@app/core/services/authentication/auth-http-interceptor';
import { RedirectService } from '@app/core/services/authentication/redirect.service';
import { UrlService } from '@app/core/services/url.service';
import { describe, expect, it, vi } from 'vitest';
import { AddServerModalComponent } from './add-server-modal.component';

describe('AddServerModalComponent', () => {
    it('blocks a reserved name through the interceptor and accepts a later available name', async () => {
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(withInterceptors([authHttpInterceptor])),
                provideHttpClientTesting(),
                AddServerModalComponent,
                { provide: UrlService, useValue: { apiUrl: '/api' } },
                { provide: Router, useValue: {} },
                { provide: ActivatedRoute, useValue: {} },
                { provide: RedirectService, useValue: {} },
                { provide: MatDialog, useValue: {} },
                { provide: MatDialogRef, useValue: { close: vi.fn() } },
                { provide: MAT_DIALOG_DATA, useValue: null }
            ]
        });
        const component = TestBed.inject(AddServerModalComponent);
        const http = TestBed.inject(HttpTestingController);
        component.form.patchValue({ port: '2302', apiPort: '2303', profileName: 'main', hostName: 'Main', password: 'p', adminPassword: 'a' });
        component.form.controls.name.markAsDirty();
        component.form.controls.name.setValue('killall');
        await vi.waitFor(() => {
            const request = http.match((req) => req.urlWithParams.includes('name=killall'))[0];
            expect(request).toBeDefined();
            request.flush({ statusCode: 400, error: 'killall is a reserved server name' }, { status: 400, statusText: 'Bad Request' });
        });
        expect(component.form.controls.name.errors).toEqual({ unavailable: true });
        expect(component.nameFault).toBe('killall is a reserved server name');
        expect(component.form.valid).toBe(false);
        component.form.controls.name.setValue('available');
        await vi.waitFor(() => {
            const request = http.match((req) => req.urlWithParams.includes('name=available'))[0];
            expect(request).toBeDefined();
            request.flush(false);
        });
        await vi.waitFor(() => expect(component.form.valid).toBe(true));
        http.verify();
    });
});
