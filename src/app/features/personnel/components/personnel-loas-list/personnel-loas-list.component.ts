import { Component, EventEmitter, Input, OnInit, Output, ViewChild, inject, ChangeDetectionStrategy } from '@angular/core';
import { Permissions } from '@app/core/services/permissions';
import { PermissionsService } from '@app/core/services/permissions.service';
import { PagedEvent, PaginatorComponent } from '@app/shared/components/elements/paginator/paginator.component';
import { buildQuery } from '@app/shared/services/helper.service';
import { first } from 'rxjs/operators';
import { HttpParams } from '@angular/common/http';
import { PagedResult } from '@app/shared/models/paged-result';
import { Loa, LoaReviewState } from '@app/features/command/models/loa';
import { LoaService } from '@app/shared/services/loa.service';
import { expansionAnimations } from '@app/shared/services/animations.service';
import { DateMode, DateModeItem, ViewMode, ViewModeItem } from '../personnel-loas/personnel-loas.component';
import { UksfError } from '@app/shared/models/response';
import { MessageModalComponent } from '@app/shared/modals/message-modal/message-modal.component';
import { MatDialog } from '@angular/material/dialog';
import { PaginatorComponent as PaginatorComponent_1 } from '../../../../shared/components/elements/paginator/paginator.component';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatAccordion } from '@angular/material/expansion';
import { MatCard } from '@angular/material/card';
import { NgClass, TitleCasePipe, DatePipe } from '@angular/common';
import { SpotlightDirective } from '../../../../shared/directives/spotlight.directive';
import { MatIcon } from '@angular/material/icon';
import { MatDivider } from '@angular/material/divider';
import { FlexFillerComponent } from '../../../../shared/components/elements/flex-filler/flex-filler.component';
import { MatButton } from '@angular/material/button';

export type SelectionMode = 'current' | 'future' | 'past';

@Component({
    selector: 'app-personnel-loas-list',
    templateUrl: './personnel-loas-list.component.html',
    styleUrls: ['../personnel-page/personnel-page.component.scss', '../personnel-loas/personnel-loas.component.scss', './personnel-loas-list.component.scss'],
    animations: [expansionAnimations.indicatorRotate, expansionAnimations.bodyExpansion],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [PaginatorComponent_1, MatProgressSpinner, MatAccordion, MatCard, NgClass, SpotlightDirective, MatIcon, MatDivider, FlexFillerComponent, MatButton, TitleCasePipe, DatePipe]
})
export class PersonnelLoasListComponent implements OnInit {
    private loaService = inject(LoaService);
    private permissions = inject(PermissionsService);
    private dialog = inject(MatDialog);

    @ViewChild(PaginatorComponent) paginator: PaginatorComponent;
    @Input() selectionMode: SelectionMode = 'current';
    @Input() viewMode: ViewMode = 'all';
    @Input() dateMode: DateMode = 'all';
    @Input() deletable: boolean = true;
    @Output() deleteEvent = new EventEmitter<Loa>();
    loaded: boolean = false;
    loaReviewState = LoaReviewState;
    loas: Loa[] = [];
    totalLoas: number = 0;
    pageIndex: number = 0;
    pageSize: number = 15;
    @Input() filterString: string = '';
    @Input() selectedDate: Date | null = null;

    selectedIndex: number = -1;

    ngOnInit(): void {
        this.getLoas();
    }

    update(newDateMode: DateModeItem, newViewMode: ViewModeItem, filter: string, newSelectedDate: Date | null = null) {
        this.dateMode = newDateMode.mode;
        this.viewMode = newViewMode.mode;
        this.filterString = filter;
        this.selectedDate = newSelectedDate;
        this.getLoas();
    }

    getLoas() {
        const query: string = buildQuery(this.filterString);

        let httpParams: HttpParams = new HttpParams()
            .set('page', this.pageIndex + 1)
            .set('pageSize', this.pageSize)
            .set('query', query)
            .set('selectionMode', this.selectionMode)
            .set('dateMode', this.dateMode)
            .set('viewMode', this.viewMode);

        if (this.selectedDate) {
            httpParams = httpParams.set('selectedDate', this.selectedDate.toISOString());
        }

        this.loaService
            .getLoas(httpParams)
            .pipe(first())
            .subscribe({
                next: (pagedLoas: PagedResult<Loa>) => {
                    this.loaded = true;
                    this.selectedIndex = -1;
                    this.loas = pagedLoas.data;
                    this.totalLoas = pagedLoas.totalCount;
                    this.updateComputedProperties();
                },
                error: (error: UksfError) => {
                    this.dialog.open(MessageModalComponent, {
                        data: { message: error.error }
                    });
                    this.loaded = true;
                }
            });
    }

    page(pagedEvent: PagedEvent) {
        this.pageIndex = pagedEvent.pageIndex;
        this.pageSize = pagedEvent.pageSize;

        this.getLoas();
    }

    min(a, b) {
        return Math.min(a, b);
    }

    getExpandedState(loaIndex) {
        return loaIndex === this.selectedIndex ? 'expanded' : 'collapsed';
    }

    activate(loaIndex) {
        this.selectedIndex = this.selectedIndex === loaIndex ? -1 : loaIndex;
    }

    updateComputedProperties() {
        this.loas.forEach((loa) => {
            loa._canViewReason = this.canViewReason(loa);
            loa._canDelete = this.canDelete(loa);
        });
    }

    canViewReason(loa: Loa) {
        if (loa.inChainOfCommand) {
            return true;
        }

        return this.permissions.hasPermission(Permissions.NCO) || this.permissions.hasPermission(Permissions.COMMAND) || this.permissions.hasPermission(Permissions.RECRUITER);
    }

    canDelete(loa: Loa) {
        if (!this.deletable) {
            return false;
        }

        if (loa.inChainOfCommand) {
            return true;
        }

        return this.permissions.hasPermission(Permissions.PERSONNEL);
    }

    delete(loa: Loa) {
        this.deleteEvent.emit(loa);
    }
}
