import { HttpClient } from '@angular/common/http';
import { first } from 'rxjs';
import { UksfError } from '@app/shared/models/response';

export function startSteamConnection(http: HttpClient, apiUrl: string, application: boolean, showError: (message: string) => void): void {
    http.post<{ url: string }>(`${apiUrl}/steamconnection/start`, {
        returnOrigin: window.location.origin,
        application
    }, { withCredentials: true }).pipe(first()).subscribe({
        next: (body) => {
            if (body?.url) window.location.assign(body.url);
            else showError('Steam failed to connect');
        },
        error: (error: UksfError) => showError(error?.error || 'Steam failed to connect')
    });
}
