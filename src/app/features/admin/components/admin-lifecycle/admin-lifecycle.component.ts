import { ChangeDetectionStrategy, Component, DestroyRef, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { Subject, auditTime, catchError, interval, merge, of, startWith, switchMap } from 'rxjs';
import { UrlService } from '@app/core/services/url.service';
import { ServersHubService } from '@app/features/operations/services/servers-hub.service';
import { DefaultContentAreasComponent } from '@app/shared/components/content-areas/default-content-areas/default-content-areas.component';
import { FullContentAreaComponent } from '@app/shared/components/content-areas/full-content-area/full-content-area.component';
import { GameServerLifecycle } from '../../models/server-lifecycle';
import { LifecycleRow, lifecycleRow } from './lifecycle-rows';

export const LIFECYCLE_POLL_MS = 10000;
export const LIFECYCLE_PUSH_SETTLE_MS = 1000;

@Component({
    selector: 'app-admin-lifecycle',
    templateUrl: './admin-lifecycle.component.html',
    styleUrls: ['./admin-lifecycle.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [DefaultContentAreasComponent, FullContentAreaComponent, DatePipe]
})
export class AdminLifecycleComponent implements OnInit, OnDestroy {
    private httpClient = inject(HttpClient);
    private urls = inject(UrlService);
    private serversHub = inject(ServersHubService);
    private destroyRef = inject(DestroyRef);
    private pushed$ = new Subject<void>();

    rows = signal<LifecycleRow[] | null>(null);
    error = signal<string | null>(null);
    updatedAt = signal<Date | null>(null);

    private onPush = () => this.pushed$.next();

    ngOnInit(): void {
        this.serversHub.connect();
        this.serversHub.on('ReceiveServersUpdate', this.onPush);
        this.serversHub.on('ReceiveServerUpdate', this.onPush);
        this.serversHub.on('ReceiveLifecycleChanged', this.onPush);

        merge(this.pushed$.pipe(auditTime(LIFECYCLE_PUSH_SETTLE_MS)), this.serversHub.reconnected$, interval(LIFECYCLE_POLL_MS))
            .pipe(
                startWith(null),
                switchMap(() =>
                    this.httpClient.get<GameServerLifecycle[]>(`${this.urls.apiUrl}/gameservers/lifecycle`).pipe(
                        catchError((error) => {
                            this.error.set(error?.error?.error ?? error?.message ?? 'Failed to load lifecycle');
                            return of(null);
                        })
                    )
                ),
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe((servers) => {
                if (!servers) return;
                this.error.set(null);
                const refreshedAt = new Date();
                this.rows.set(servers.map((server) => lifecycleRow(server, refreshedAt.getTime())));
                this.updatedAt.set(refreshedAt);
            });
    }

    ngOnDestroy(): void {
        this.serversHub.off('ReceiveServersUpdate', this.onPush);
        this.serversHub.off('ReceiveServerUpdate', this.onPush);
        this.serversHub.off('ReceiveLifecycleChanged', this.onPush);
        this.serversHub.disconnect();
    }
}
