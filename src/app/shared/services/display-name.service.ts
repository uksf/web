import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { first } from 'rxjs/operators';
import { UrlService } from '@app/core/services/url.service';

@Injectable({ providedIn: 'root' })
export class DisplayNameService {
    private httpClient = inject(HttpClient);
    private urls = inject(UrlService);
    private cache = new Map<string, Promise<string>>();

    getName(id: string): Promise<string> {
        if (!id) {
            return Promise.reject();
        }

        const cached = this.cache.get(id);
        if (cached) {
            return cached;
        }

        let resolveRequest: (name: string) => void;
        let rejectRequest: () => void;
        const request = new Promise<string>((resolve, reject) => {
            resolveRequest = resolve;
            rejectRequest = reject;
        });
        this.cache.set(id, request);

        this.httpClient
            .get(this.urls.apiUrl + `/displayName/${id}`, {
                responseType: 'text'
            })
            .pipe(first())
            .subscribe({
                next: (name: string) => {
                    if (name) {
                        resolveRequest(name);
                    } else {
                        this.cache.delete(id);
                        rejectRequest();
                    }
                },
                error: () => {
                    this.cache.delete(id);
                    rejectRequest();
                }
            });

        return request;
    }
}
