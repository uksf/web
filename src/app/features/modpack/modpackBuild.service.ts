import { Injectable, OnDestroy, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { merge, of, Subject, switchMap, takeUntil } from 'rxjs';
import { UrlService } from '@app/core/services/url.service';
import { ModpackHubService } from './services/modpack-hub.service';
import { ModpackBuildSummary } from './models/modpack-build-summary';

@Injectable({ providedIn: 'root' })
export class ModpackBuildService implements OnDestroy {
    private httpClient = inject(HttpClient);
    private urls = inject(UrlService);
    private modpackHub = inject(ModpackHubService);

    builds: ModpackBuildSummary[] = [];
    private onReceiveBuild: ((build: ModpackBuildSummary) => void) | null = null;
    private readonly disconnect$ = new Subject<void>();

    ngOnDestroy(): void {
        this.disconnect();
    }

    connect(callback: () => void, newBuildCallback: (id: string) => void) {
        this.modpackHub.connect();
        this.onReceiveBuild = (build: ModpackBuildSummary) => {
            this.patchBuild(build);
            newBuildCallback(build.id);
        };
        this.modpackHub.on('ReceiveBuild', this.onReceiveBuild);

        merge(of(undefined), this.modpackHub.reconnected$)
            .pipe(
                switchMap(() => this.httpClient.get<ModpackBuildSummary[]>(this.urls.apiUrl + '/modpack/builds')),
                takeUntil(this.disconnect$)
            )
            .subscribe({
                next: (builds) => {
                    this.builds = builds;
                    callback();
                }
            });
    }

    disconnect() {
        this.disconnect$.next();
        if (this.onReceiveBuild) {
            this.modpackHub.off('ReceiveBuild', this.onReceiveBuild);
            this.onReceiveBuild = null;
        }
        this.modpackHub.disconnect();
    }

    sortBuilds() {
        this.builds.sort((a: ModpackBuildSummary, b: ModpackBuildSummary) => (a.buildNumber > b.buildNumber ? -1 : a.buildNumber < b.buildNumber ? 1 : 0));
    }

    patchBuild(build: ModpackBuildSummary) {
        const index = this.builds.findIndex((x) => x.id === build.id);
        if (index === -1) {
            this.builds.unshift(build);
        } else {
            this.builds.splice(index, 1, build);
        }

        this.sortBuilds();
    }
}
