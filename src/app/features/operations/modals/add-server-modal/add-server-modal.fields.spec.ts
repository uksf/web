import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { authHttpInterceptor } from '@app/core/services/authentication/auth-http-interceptor';
import { RedirectService } from '@app/core/services/authentication/redirect.service';
import { UrlService } from '@app/core/services/url.service';
import { getValidationError } from '@app/shared/services/form-helper.service';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AddServerModalComponent } from './add-server-modal.component';

const server = {
    id: 'server-1',
    name: 'Quaternary',
    port: 2342,
    apiPort: 6400,
    numberHeadlessClients: 1,
    profileName: 'QuaternaryServer',
    hostName: 'UKSF | Quaternary',
    password: 'entry-pass',
    adminPassword: 'entry-admin',
    environment: 0,
    serverOption: 0
};

function setup(data: { server: typeof server } | null) {
    TestBed.resetTestingModule();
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
            { provide: MAT_DIALOG_DATA, useValue: data }
        ]
    });
    return { component: TestBed.inject(AddServerModalComponent), http: TestBed.inject(HttpTestingController) };
}

function credentials(http: HttpTestingController) {
    return http.expectOne('/api/gameservers/server-1');
}

describe('AddServerModalComponent credential hydration', () => {
    afterEach(() => {
        TestBed.inject(HttpTestingController).verify();
        TestBed.resetTestingModule();
    });

    it('hydrates the untouched admin password and saves that pair when only the server password was edited', () => {
        const { component, http } = setup({ server });
        const pending = credentials(http);
        component.form.controls.password.markAsDirty();
        component.form.controls.password.setValue('typed-pass');
        pending.flush({ password: 'stored-pass', adminPassword: 'stored-admin' });
        expect(component.form.controls.password.value).toBe('typed-pass');
        expect(component.form.controls.adminPassword.value).toBe('stored-admin');
        expect(component.server.password).toBe('stored-pass');
        expect(component.server.adminPassword).toBe('stored-admin');
        expect(component.changes.has('adminPassword')).toBe(false);
        component.submit();
        const patch = http.expectOne({ method: 'PATCH', url: '/api/gameservers' });
        expect(patch.request.body).toMatchObject({ password: 'typed-pass', adminPassword: 'stored-admin' });
        patch.flush(false);
    });

    it('hydrates the untouched server password and saves that pair when only the admin password was edited', () => {
        const { component, http } = setup({ server });
        const pending = credentials(http);
        component.form.controls.adminPassword.markAsDirty();
        component.form.controls.adminPassword.setValue('typed-admin');
        pending.flush({ password: 'stored-pass', adminPassword: 'stored-admin' });
        expect(component.form.controls.adminPassword.value).toBe('typed-admin');
        expect(component.form.controls.password.value).toBe('stored-pass');
        expect(component.server.password).toBe('stored-pass');
        expect(component.server.adminPassword).toBe('stored-admin');
        expect(component.changes.has('password')).toBe(false);
        component.submit();
        const patch = http.expectOne({ method: 'PATCH', url: '/api/gameservers' });
        expect(patch.request.body).toMatchObject({ password: 'stored-pass', adminPassword: 'typed-admin' });
        patch.flush(false);
    });

    it('keeps a cleared server password blank and records both saved credentials', () => {
        const { component, http } = setup({ server });
        const pending = credentials(http);
        component.form.controls.password.markAsDirty();
        component.form.controls.password.setValue('temp');
        component.form.controls.password.setValue('');
        pending.flush({ password: 'stored-pass', adminPassword: 'stored-admin' });
        expect(component.form.controls.password.value).toBe('');
        expect(component.form.controls.adminPassword.value).toBe('stored-admin');
        expect(component.server.password).toBe('stored-pass');
        expect(component.server.adminPassword).toBe('stored-admin');
        expect(component.changes.has('password')).toBe(true);
        expect(component.changes.has('adminPassword')).toBe(false);
    });

    it('updates both baselines when both password fields were edited', () => {
        const { component, http } = setup({ server });
        const pending = credentials(http);
        component.form.controls.password.markAsDirty();
        component.form.controls.adminPassword.markAsDirty();
        component.form.controls.password.setValue('mine');
        component.form.controls.adminPassword.setValue('mine-admin');
        pending.flush({ password: 'stored-pass', adminPassword: 'stored-admin' });
        expect(component.form.controls.password.value).toBe('mine');
        expect(component.form.controls.adminPassword.value).toBe('mine-admin');
        expect(component.server.password).toBe('stored-pass');
        expect(component.server.adminPassword).toBe('stored-admin');
        component.form.controls.password.setValue('stored-pass');
        component.form.controls.adminPassword.setValue('stored-admin');
        expect(component.changes.has('password')).toBe(false);
        expect(component.changes.has('adminPassword')).toBe(false);
    });
});

describe('AddServerModalComponent availability faults', () => {
    afterEach(() => {
        TestBed.inject(HttpTestingController).verify();
        TestBed.resetTestingModule();
    });

    it('blocks a 503 name check and a network api port check until each current check succeeds', async () => {
        const { component, http } = setup(null);
        component.form.patchValue({ port: '2302', profileName: 'main', hostName: 'Main', password: 'p', adminPassword: 'a' });
        component.form.controls.name.markAsDirty();
        component.form.controls.name.setValue('Held');
        const held = await vi.waitFor(() => {
            const request = http.match((req) => req.urlWithParams.includes('name=Held'))[0];
            expect(request).toBeDefined();
            return request;
        });
        component.form.controls.name.setValue('Outpost');
        const failed = await vi.waitFor(() => {
            const request = http.match((req) => req.urlWithParams.includes('name=Outpost'))[0];
            expect(request).toBeDefined();
            return request;
        });
        failed.flush({ error: 'Servers are unavailable', statusCode: 503 }, { status: 503, statusText: 'Service Unavailable' });
        await vi.waitFor(() => expect(component.form.controls.name.errors).toEqual({ unavailable: true }));
        expect(getValidationError(component.form.controls.name, component.validationMessages.name)).toBe('Servers are unavailable');
        if (!held.cancelled) held.flush(false);
        expect(component.form.controls.name.errors).toEqual({ unavailable: true });
        expect(component.form.valid).toBe(false);
        http.expectNone((req) => req.method === 'PUT');
        component.form.controls.name.setValue('Free');
        const freed = await vi.waitFor(() => {
            const request = http.match((req) => req.urlWithParams.includes('name=Free'))[0];
            expect(request).toBeDefined();
            return request;
        });
        freed.flush(false);
        await vi.waitFor(() => expect(component.form.controls.name.errors).toBeNull());
        component.form.controls.apiPort.markAsDirty();
        component.form.controls.apiPort.setValue('7100');
        const offline = await vi.waitFor(() => {
            const request = http.match((req) => req.urlWithParams.includes('name=7100'))[0];
            expect(request).toBeDefined();
            return request;
        });
        offline.error({ type: 'error' } as ProgressEvent);
        await vi.waitFor(() => expect(component.form.controls.apiPort.errors).toEqual({ unavailable: true }));
        expect(getValidationError(component.form.controls.apiPort, component.validationMessages.apiPort)).toBe('Network error - unable to reach the server');
        expect(getValidationError(component.form.controls.name, component.validationMessages.name)).toBe('');
        expect(component.form.valid).toBe(false);
        http.expectNone((req) => req.method === 'PUT');
        component.form.controls.apiPort.setValue('7101');
        const ready = await vi.waitFor(() => {
            const request = http.match((req) => req.urlWithParams.includes('name=7101'))[0];
            expect(request).toBeDefined();
            return request;
        });
        ready.flush(false);
        await vi.waitFor(() => expect(component.form.valid).toBe(true));
        component.submit();
        const put = http.expectOne({ method: 'PUT', url: '/api/gameservers' });
        const body = typeof put.request.body === 'string' ? JSON.parse(put.request.body) : put.request.body;
        expect(body).toMatchObject({ name: 'Free', apiPort: '7101' });
        put.flush(null);
    });
});
