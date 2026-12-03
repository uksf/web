import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { first } from 'rxjs/operators';
import { Subscription } from 'rxjs';
import { ResourceSample } from '@app/features/admin/models/resources';
import { ResourcesHubService, ResourcesService } from '../../services/resources.service';
import { ResourceChartComponent } from './resource-chart.component';
import * as view from './resource-view';

const receiveSample = 'ReceiveResourceSample';
const topProcesses = 15;

@Component({
    selector: 'app-resources-live',
    templateUrl: './resources-live.component.html',
    styleUrls: ['./resources.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ResourceChartComponent]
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
    runs = computed(() => view.armaRuns(this.latest()?.arma ?? []));
    groups = computed(() => [...(this.latest()?.groups ?? [])].sort((left, right) => (right.cpu ?? -1) - (left.cpu ?? -1)));
    processes = computed(() =>
        [...(this.latest()?.processes ?? [])]
            .filter((process) => process.group !== 'arma')
            .sort((left, right) => (right.cpu ?? -1) - (left.cpu ?? -1))
            .slice(0, topProcesses)
    );
    alerts = computed(() => this.latest()?.alerts ?? []);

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
