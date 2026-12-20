import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { MatDialog } from '@angular/material/dialog';
import { throwError } from 'rxjs';
import { ModpackBuildProcessService } from './modpackBuildProcess.service';
import { DisplayNameService } from '@app/shared/services/display-name.service';
import { UrlService } from '@app/core/services/url.service';

describe('ModpackBuildProcessService', () => {
    let service: ModpackBuildProcessService;
    let httpClient: { get: ReturnType<typeof vi.fn>; post: ReturnType<typeof vi.fn> };
    let dialog: { open: ReturnType<typeof vi.fn> };

    beforeEach(() => {
        httpClient = { get: vi.fn(), post: vi.fn() };
        dialog = { open: vi.fn() };

        TestBed.configureTestingModule({
            providers: [
                ModpackBuildProcessService,
                { provide: DisplayNameService, useValue: { getName: vi.fn() } },
                { provide: HttpClient, useValue: httpClient },
                { provide: UrlService, useValue: { apiUrl: 'http://test' } },
                { provide: MatDialog, useValue: dialog }
            ]
        });
        service = TestBed.inject(ModpackBuildProcessService);
    });

    it('formats durations over an hour without wrapping minutes', () => {
        const start = new Date('2025-01-01T10:00:00Z');
        const end = new Date('2025-01-01T11:05:07Z');

        expect(service.duration(start, end)).toBe('65m 07s');
    });

    it('clamps negative durations to zero', () => {
        const start = new Date('2025-01-01T10:05:00Z');
        const end = new Date('2025-01-01T10:00:00Z');

        expect(service.duration(start, end)).toBe('0m 00s');
    });

    it('invokes errorCallback and opens error modal when rebuild fails', () => {
        httpClient.post.mockReturnValue(throwError(() => ({ error: 'Build failed' })));
        const onSuccess = vi.fn();
        const onError = vi.fn();

        service.rebuild({ id: 'b1' }, onSuccess, onError);

        expect(onSuccess).not.toHaveBeenCalled();
        expect(onError).toHaveBeenCalledTimes(1);
        expect(dialog.open).toHaveBeenCalled();
    });
});
