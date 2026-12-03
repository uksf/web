import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { first } from 'rxjs/operators';
import { Subscription } from 'rxjs';
import { DiskSample, ResourceSample } from '@app/features/admin/models/resources';
import { ResourcesHubService, ResourcesService } from '../../services/resources.service';
import { ResourceChartComponent } from './resource-chart.component';
import { ResourceTableComponent } from './resource-table.component';
import * as columns from './resource-columns';
import * as view from './resource-view';

const receiveSample = 'ReceiveResourceSample';

@Component({
    selector: 'app-resources-live',
    templateUrl: './resources-live.component.html',
    styleUrls: ['./resources.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ResourceChartComponent, ResourceTableComponent]
})
export class ResourcesLiveComponent implements OnInit, OnDestroy {
    private resourcesService = inject(ResourcesService);
    private hub = inject(ResourcesHubService);
    private reconnected: Subscription | null = null;
    private readonly onSample = (...args: unknown[]) => this.receive(args[0] as ResourceSample);

    readonly view = view;
    loaded = signal(false);
    supported = signal(true);
    samples = signal<ResourceSample[]>([]);
    latest = signal<ResourceSample | null>(null);

    times = computed(() => this.samples().map((sample) => Date.parse(sample.at)));
    charts = computed(() => view.liveCharts(this.samples()));
    alerts = computed(() => this.latest()?.alerts ?? []);
    private readonly levelOf = (target: string) => this.level(target);
    runs = computed(() => view.armaRuns(this.latest()?.arma ?? []).map((run) => ({ ...run, rows: columns.armaRows(run, this.levelOf) })));
    private host = computed<columns.HostShape>(() => ({ cpus: this.latest()?.host.cpus ?? 0, memTotalMiB: this.latest()?.host.memTotalMiB ?? 0 }), {
        equal: (left, right) => left.cpus === right.cpus && left.memTotalMiB === right.memTotalMiB
    });
    armaColumns = computed(() => columns.armaColumns(this.host()));
    groupColumns = computed(() => columns.groupColumns(this.host()));
    processColumns = computed(() => columns.processColumns(this.host()));
    groupRows = computed(() => columns.groupRows(this.latest()?.groups ?? [], this.levelOf));
    processRows = computed(() =>
        columns.processRows(
            (this.latest()?.processes ?? []).filter((process) => process.group !== 'arma'),
            this.levelOf
        )
    );

    ngOnInit(): void {
        this.load();
        this.hub.connect();
        this.hub.on(receiveSample, this.onSample);
        this.reconnected = this.hub.reconnected$.subscribe({ next: () => this.load() });
    }

    ngOnDestroy(): void {
        this.reconnected?.unsubscribe();
        this.hub.off(receiveSample, this.onSample);
        this.hub.disconnect();
    }

    memoryUsed(sample: ResourceSample): number {
        return sample.host.memTotalMiB - sample.host.memAvailableMiB;
    }

    diskUsed(disk: DiskSample): number {
        return disk.freeMiB === null || !disk.totalMiB ? 0 : 100 - (view.share(disk.freeMiB, disk.totalMiB) ?? 0);
    }

    level(target: string): string {
        return view.alertLevel(this.alerts(), target) ?? '';
    }

    private load(): void {
        this.resourcesService
            .getLive()
            .pipe(first())
            .subscribe({
                next: (live) => {
                    this.supported.set(live.supported);
                    this.samples.set(live.samples);
                    this.latest.set(live.latest);
                    this.loaded.set(true);
                }
            });
    }

    private receive(sample: ResourceSample): void {
        this.samples.update((samples) => view.appendLive(samples, sample));
        this.latest.set(sample);
    }
}
