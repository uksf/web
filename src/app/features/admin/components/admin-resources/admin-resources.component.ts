import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { first } from 'rxjs/operators';
import { DefaultContentAreasComponent } from '@app/shared/components/content-areas/default-content-areas/default-content-areas.component';
import { FullContentAreaComponent } from '@app/shared/components/content-areas/full-content-area/full-content-area.component';
import { ResourceRun } from '../../models/resources';
import { ResourcesService } from '../../services/resources.service';
import { ResourcesLiveComponent } from './resources-live.component';
import { ResourcesHistoryComponent } from './resources-history.component';
import * as view from './resource-view';

const presets = [1, 6, 24, 24 * 7];

@Component({
    selector: 'app-admin-resources',
    templateUrl: './admin-resources.component.html',
    styleUrls: ['./admin-resources.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [DefaultContentAreasComponent, FullContentAreaComponent, FormsModule, ResourcesLiveComponent, ResourcesHistoryComponent]
})
export class AdminResourcesComponent implements OnInit {
    private resourcesService = inject(ResourcesService);

    readonly view = view;
    readonly presets = presets;
    runs = signal<ResourceRun[]>([]);
    range = signal<view.TimeRange | null>(null);
    activeHours = signal<number | null>(null);
    selectedRun = signal<string | null>(null);
    fromInput = '';
    toInput = '';

    ngOnInit(): void {
        this.resourcesService
            .getRuns()
            .pipe(first())
            .subscribe({ next: (runs) => this.runs.set(runs) });
    }

    showLive(): void {
        this.show(null, null, null);
    }

    selectHours(hours: number): void {
        this.show(view.lastHours(hours, new Date()), hours, null);
    }

    selectRun(id: string | null): void {
        const run = this.runs().find((item) => item.id === id);
        if (run) {
            this.show(view.runRange(run, new Date()), null, run.id);
        }
    }

    selectInputs(): void {
        const from = new Date(this.fromInput);
        const to = new Date(this.toInput);
        if (!isNaN(from.getTime()) && !isNaN(to.getTime()) && to > from) {
            this.show({ from, to }, null, null);
        }
    }

    zoom(range: view.TimeRange): void {
        this.show(range, null, null);
    }

    hoursLabel(hours: number): string {
        return hours >= 24 ? `Last ${hours / 24} d` : `Last ${hours} h`;
    }

    private show(range: view.TimeRange | null, hours: number | null, run: string | null): void {
        this.range.set(range);
        this.activeHours.set(hours);
        this.selectedRun.set(run);
        this.fromInput = range ? localInput(range.from) : '';
        this.toInput = range ? localInput(range.to) : '';
    }
}

function localInput(date: Date): string {
    const offset = date.getTimezoneOffset() * 60 * 1000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}
