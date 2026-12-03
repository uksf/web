import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { first } from 'rxjs/operators';
import { forkJoin } from 'rxjs';
import { ResourceEvent, ResourceHistory, ResourceRun, ResourceSample } from '@app/features/admin/models/resources';
import { ResourcesService } from '../../services/resources.service';
import { ResourceChartComponent } from './resource-chart.component';
import { historyCharts } from './history-view';
import * as view from './resource-view';

const presets = [1, 6, 24, 24 * 7];
const eventPaddingMs = 5 * 60 * 1000;
const pickedProcesses = 20;

@Component({
    selector: 'app-resources-history',
    templateUrl: './resources-history.component.html',
    styleUrls: ['./resources.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ResourceChartComponent, FormsModule]
})
export class ResourcesHistoryComponent implements OnInit {
    private resourcesService = inject(ResourcesService);

    readonly view = view;
    readonly presets = presets;
    runs = signal<ResourceRun[]>([]);
    selectedRun = signal<string | null>(null);
    range = signal<view.TimeRange | null>(null);
    history = signal<ResourceHistory | null>(null);
    events = signal<ResourceEvent[]>([]);
    loading = signal(false);
    picked = signal<ResourceSample | null>(null);
    fromInput = '';
    toInput = '';

    charts = computed(() => {
        const history = this.history();
        return history ? historyCharts(history, this.events(), new Date()) : [];
    });
    pickedProcesses = computed(() =>
        [...(this.picked()?.processes ?? [])].sort((left, right) => (right.cpu ?? -1) - (left.cpu ?? -1)).slice(0, pickedProcesses)
    );

    ngOnInit(): void {
        this.resourcesService
            .getRuns()
            .pipe(first())
            .subscribe({
                next: (runs) => {
                    this.runs.set(runs);
                    if (runs.length > 0) {
                        this.selectRun(runs[0]);
                    } else {
                        this.selectHours(presets[0]);
                    }
                }
            });
    }

    selectRun(run: ResourceRun): void {
        this.selectedRun.set(run.id);
        this.show(view.runRange(run, new Date()));
    }

    selectHours(hours: number): void {
        this.selectedRun.set(null);
        this.show(view.lastHours(hours, new Date()));
    }

    selectInputs(): void {
        const from = new Date(this.fromInput);
        const to = new Date(this.toInput);
        if (!isNaN(from.getTime()) && !isNaN(to.getTime()) && to > from) {
            this.selectedRun.set(null);
            this.show({ from, to });
        }
    }

    selectEvent(event: ResourceEvent): void {
        const end = event.end ? Date.parse(event.end) : Date.now();
        this.selectedRun.set(null);
        this.show({ from: new Date(Date.parse(event.start) - eventPaddingMs), to: new Date(end + eventPaddingMs) });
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

    private show(range: view.TimeRange): void {
        this.range.set(range);
        this.fromInput = localInput(range.from);
        this.toInput = localInput(range.to);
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

function localInput(date: Date): string {
    const offset = date.getTimezoneOffset() * 60 * 1000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}
