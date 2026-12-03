import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatChipListbox, MatChipOption } from '@angular/material/chips';
import { first, map } from 'rxjs/operators';
import { DefaultContentAreasComponent } from '@app/shared/components/content-areas/default-content-areas/default-content-areas.component';
import { FullContentAreaComponent } from '@app/shared/components/content-areas/full-content-area/full-content-area.component';
import { ButtonComponent } from '@app/shared/components/elements/button-pending/button.component';
import { DateInputComponent } from '@app/shared/components/elements/date-input/date-input.component';
import { DropdownComponent } from '@app/shared/components/elements/dropdown/dropdown.component';
import { IDropdownElement } from '@app/shared/components/elements/dropdown-base/dropdown-base.component';
import { FlexFillerComponent } from '@app/shared/components/elements/flex-filler/flex-filler.component';
import { TextInputComponent } from '@app/shared/components/elements/text-input/text-input.component';
import { ResourceRun } from '../../models/resources';
import { ResourcesService } from '../../services/resources.service';
import { ResourcesLiveComponent } from './resources-live.component';
import { ResourcesHistoryComponent } from './resources-history.component';
import * as view from './resource-view';

type Chip = 'live' | number;

const presets: { value: Chip; label: string }[] = [
    { value: 'live', label: 'Live' },
    { value: 1, label: 'Last 1 h' },
    { value: 6, label: 'Last 6 h' },
    { value: 24, label: 'Last 1 d' },
    { value: 24 * 7, label: 'Last 7 d' }
];

@Component({
    selector: 'app-admin-resources',
    templateUrl: './admin-resources.component.html',
    styleUrls: ['./admin-resources.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        DefaultContentAreasComponent,
        FullContentAreaComponent,
        FormsModule,
        MatChipListbox,
        MatChipOption,
        DropdownComponent,
        DateInputComponent,
        TextInputComponent,
        ButtonComponent,
        FlexFillerComponent,
        ResourcesLiveComponent,
        ResourcesHistoryComponent
    ]
})
export class AdminResourcesComponent implements OnInit {
    private resourcesService = inject(ResourcesService);

    readonly view = view;
    readonly presets = presets;
    runs = signal<ResourceRun[]>([]);
    range = signal<view.TimeRange | null>(null);
    chip = signal<Chip | null>('live');
    selectedRun = signal<string | null>(null);
    runElements$ = toObservable(this.runs).pipe(map((runs) => runs.map(runElement)));
    runElement = computed(() => {
        const run = this.runs().find((item) => item.id === this.selectedRun());
        return run ? runElement(run) : null;
    });
    fromDate: Date | null = null;
    fromTime = '';
    toDate: Date | null = null;
    toTime = '';

    ngOnInit(): void {
        this.resourcesService
            .getRuns()
            .pipe(first())
            .subscribe({ next: (runs) => this.runs.set(runs) });
    }

    pickChip(chip: Chip): void {
        this.show(chip === 'live' ? null : view.lastHours(chip, new Date()), chip, null);
    }

    selectRun(element: IDropdownElement | null): void {
        const run = this.runs().find((item) => item.id === element?.value);
        if (run) {
            this.show(view.runRange(run, new Date()), null, run.id);
        }
    }

    selectInputs(): void {
        const from = withTime(this.fromDate, this.fromTime);
        const to = withTime(this.toDate, this.toTime);
        if (from && to && to > from) {
            this.show({ from, to }, null, null);
        }
    }

    zoom(range: view.TimeRange): void {
        this.show(range, null, null);
    }

    private show(range: view.TimeRange | null, chip: Chip | null, run: string | null): void {
        this.range.set(range);
        this.chip.set(chip);
        this.selectedRun.set(run);
        this.fromDate = range ? range.from : null;
        this.fromTime = range ? clock(range.from) : '';
        this.toDate = range ? range.to : null;
        this.toTime = range ? clock(range.to) : '';
    }
}

export function runElement(run: ResourceRun): IDropdownElement {
    const name = run.kind === 'op' ? 'Op' : view.runLabel(run.runKey);
    return { value: run.id, displayValue: `${name} · ${view.ukTime(run.start)}${run.end ? '' : ' (running)'}` };
}

function clock(date: Date): string {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function withTime(date: Date | null, time: string): Date | null {
    const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim() || '00:00');
    if (!date || !match || Number(match[1]) > 23 || Number(match[2]) > 59) {
        return null;
    }
    const result = new Date(date);
    result.setHours(Number(match[1]), Number(match[2]), 0, 0);
    return result;
}
