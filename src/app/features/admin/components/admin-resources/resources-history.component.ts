import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { first } from 'rxjs/operators';
import { forkJoin } from 'rxjs';
import { ResourceEvent, ResourceHistory, ResourceSample } from '@app/features/admin/models/resources';
import { ResourcesService } from '../../services/resources.service';
import { ResourceChartComponent } from './resource-chart.component';
import { ResourceTableComponent } from './resource-table.component';
import * as columns from './resource-columns';
import { historyCharts } from './history-view';
import * as view from './resource-view';

const eventPaddingMs = 5 * 60 * 1000;

@Component({
    selector: 'app-resources-history',
    templateUrl: './resources-history.component.html',
    styleUrls: ['./resources.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ResourceChartComponent, ResourceTableComponent]
})
export class ResourcesHistoryComponent {
    private resourcesService = inject(ResourcesService);

    readonly view = view;
    range = input.required<view.TimeRange>();
    zoom = output<view.TimeRange>();
    history = signal<ResourceHistory | null>(null);
    events = signal<ResourceEvent[]>([]);
    loading = signal(false);
    picked = signal<ResourceSample | null>(null);

    charts = computed(() => {
        const history = this.history();
        return history ? historyCharts(history, this.events(), new Date()) : [];
    });
    readonly eventColumns = columns.eventColumns((event) => `${this.duration(event)}${event.end ? '' : ' (open)'}`);
    eventRows = computed(() => columns.eventRows(this.events()));
    pickedColumns = computed(() => columns.processColumns(this.picked()?.host ?? { cpus: 0, memTotalMiB: 0 }));
    pickedRows = computed(() => columns.processRows(this.picked()?.processes ?? [], () => ''));

    constructor() {
        effect(() => {
            const range = this.range();
            untracked(() => this.load(range));
        });
    }

    selectEvent(event: ResourceEvent): void {
        const end = event.end ? Date.parse(event.end) : Date.now();
        this.zoom.emit({ from: new Date(Date.parse(event.start) - eventPaddingMs), to: new Date(end + eventPaddingMs) });
    }

    pick(at: number): void {
        this.resourcesService
            .getSample(new Date(at))
            .pipe(first())
            .subscribe({ next: (sample) => this.picked.set(sample) });
    }

    duration(event: ResourceEvent): string {
        const end = event.end ? Date.parse(event.end) : Date.now();
        const seconds = Math.max(0, Math.round((end - Date.parse(event.start)) / 1000));
        return seconds >= 120 ? `${Math.round(seconds / 60)} min` : `${seconds} s`;
    }

    private load(range: view.TimeRange): void {
        this.loading.set(true);
        this.picked.set(null);
        forkJoin([this.resourcesService.getHistory(range.from, range.to), this.resourcesService.getEvents(range.from, range.to)])
            .pipe(first())
            .subscribe({
                next: ([history, events]) => {
                    this.history.set(history);
                    this.events.set(events);
                    this.loading.set(false);
                },
                error: () => this.loading.set(false)
            });
    }
}
