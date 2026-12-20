import { inject, Injector } from '@angular/core';
import { HttpErrorResponse, HttpHandlerFn, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { EMPTY, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { Router } from '@angular/router';
import { PermissionsService } from '../permissions.service';
import { UksfError } from '@app/shared/models/response';
import { MatDialog } from '@angular/material/dialog';
import { MessageModalComponent } from '@app/shared/modals/message-modal/message-modal.component';
import { RedirectService } from './redirect.service';

function getParentPath(url: string): string {
    const segments = url.split(/[?#]/)[0].split('/').filter(Boolean);
    return segments.length > 1 ? `/${segments.slice(0, -1).join('/')}` : '/';
}

function toUksfError(httpError: HttpErrorResponse): UksfError {
    const body = httpError.error;
    if (body && typeof body === 'object' && 'statusCode' in body) {
        return body as UksfError;
    }

    return {
        error: httpError.message || 'Unknown error',
        statusCode: httpError.status,
        detailCode: 0,
        validation: { reports: [] }
    };
}

export const authHttpInterceptor: HttpInterceptorFn = (req: HttpRequest<unknown>, next: HttpHandlerFn) => {
    const injector = inject(Injector);
    const router = inject(Router);
    const dialog = inject(MatDialog);
    const redirectService = inject(RedirectService);

    return next(req).pipe(
        catchError((httpError: HttpErrorResponse) => {
            if (httpError.status === 0) {
                const uksfError: UksfError = {
                    error: 'Network error - unable to reach the server',
                    statusCode: 0,
                    detailCode: 0,
                    validation: { reports: [] }
                };
                return throwError(() => uksfError);
            }

            if (httpError.status === 401) {
                redirectService.setRedirectUrl(router.url);
                injector.get(PermissionsService).revoke();
                return EMPTY;
            }

            if (httpError.status === 403) {
                router.navigate([getParentPath(router.url)]).then(() => {
                    dialog.open(MessageModalComponent, {
                        data: { message: 'You do not have the permissions needed to view this page' }
                    });
                });
                return throwError(() => toUksfError(httpError));
            }

            return throwError(() => toUksfError(httpError));
        })
    );
};
