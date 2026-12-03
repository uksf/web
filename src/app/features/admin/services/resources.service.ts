import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { UrlService } from '@app/core/services/url.service';
import { HubServiceBase } from '@app/core/services/hub-service-base';
import { ResourceEvent, ResourceHistory, ResourceRun, ResourceSample, ResourcesLive } from '@app/features/admin/models/resources';

@Injectable({ providedIn: 'root' })
export class ResourcesHubService extends HubServiceBase {
    protected readonly endpoint = 'resources';
}

@Injectable()
export class ResourcesService {
    private httpClient = inject(HttpClient);
    private urls = inject(UrlService);

    getLive(): Observable<ResourcesLive> {
        return this.httpClient.get<ResourcesLive>(`${this.urls.apiUrl}/resources/live`);
    }

    getRuns(): Observable<ResourceRun[]> {
        return this.httpClient.get<ResourceRun[]>(`${this.urls.apiUrl}/resources/runs`);
    }

    getEvents(from: Date, to: Date): Observable<ResourceEvent[]> {
        return this.httpClient.get<ResourceEvent[]>(`${this.urls.apiUrl}/resources/events`, { params: range(from, to) });
    }

    getHistory(from: Date, to: Date): Observable<ResourceHistory> {
        return this.httpClient.get<ResourceHistory>(`${this.urls.apiUrl}/resources/history`, { params: range(from, to) });
    }

    getSample(at: Date): Observable<ResourceSample | null> {
        return this.httpClient.get<ResourceSample | null>(`${this.urls.apiUrl}/resources/sample`, { params: new HttpParams().set('at', at.toISOString()) });
    }
}

function range(from: Date, to: Date): HttpParams {
    return new HttpParams().set('from', from.toISOString()).set('to', to.toISOString());
}
