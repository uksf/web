import { Component, OnDestroy, OnInit, ViewChild, inject, ChangeDetectionStrategy } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { PagedResult } from '@app/shared/models/paged-result';
import { PagedEvent, PaginatorComponent } from '@app/shared/components/elements/paginator/paginator.component';
import { Unit, UnitTreeDataSet } from '@app/features/units/models/units';
import { Account } from '@app/shared/models/account';
import { buildQuery } from '@app/shared/services/helper.service';
import { CommandUnitGroupCardComponent } from './command-unit-group-card/command-unit-group-card.component';
import { AllHubService } from '@app/core/services/all-hub.service';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged, first, takeUntil } from 'rxjs/operators';
import { UrlQueryState } from '@app/shared/utils/url-query-state';
import { MembersService } from '@app/shared/services/members.service';
import { UnitsService } from '../../services/units.service';
import { DestroyableComponent } from '@app/shared/components';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { TextInputBoxedComponent } from '../../../../shared/components/elements/text-input-boxed/text-input-boxed.component';
import { FormsModule } from '@angular/forms';
import { FlexFillerComponent } from '../../../../shared/components/elements/flex-filler/flex-filler.component';
import { PaginatorComponent as PaginatorComponent_1 } from '../../../../shared/components/elements/paginator/paginator.component';
import { MatIconButton, MatButton } from '@angular/material/button';
import { MatTooltip } from '@angular/material/tooltip';
import { MatIcon } from '@angular/material/icon';
import { MatMenuTrigger, MatMenu, MatMenuItem } from '@angular/material/menu';
import { MatAccordion } from '@angular/material/expansion';
import { CommandMemberCardComponent } from './command-member-card/command-member-card.component';
import { DefaultContentAreasComponent } from '@app/shared/components/content-areas/default-content-areas/default-content-areas.component';
import { FullContentAreaComponent } from '@app/shared/components/content-areas/full-content-area/full-content-area.component';

@Component({
    selector: 'app-command-members',
    templateUrl: './command-members.component.html',
    styleUrls: ['./command-members.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [
        DefaultContentAreasComponent,
        FullContentAreaComponent,
        MatProgressSpinner,
        TextInputBoxedComponent,
        FormsModule,
        FlexFillerComponent,
        PaginatorComponent_1,
        MatIconButton,
        MatTooltip,
        MatIcon,
        MatButton,
        MatMenuTrigger,
        MatMenu,
        MatMenuItem,
        MatAccordion,
        CommandMemberCardComponent,
        CommandUnitGroupCardComponent
    ]
})
export class CommandMembersComponent extends DestroyableComponent implements OnInit, OnDestroy {
    private membersService = inject(MembersService);
    private unitsService = inject(UnitsService);
    private allHub = inject(AllHubService);

    @ViewChild(PaginatorComponent) paginator: PaginatorComponent;
    @ViewChild(CommandUnitGroupCardComponent) unitGroupsRoot: CommandUnitGroupCardComponent;
    loaded: boolean = false;
    members: Account[] = [];
    unitRoot: Unit;
    totalMembers: number = 0;
    pageIndex: number = 0;
    pageSize: number = 15;
    filterString: string = '';
    sortMode: string = 'name';
    sortDirection: number = 1;
    sortDefinitions = [
        { mode: 'name', direction: 1, name: 'Name (A - Z)' },
        { mode: 'name', direction: -1, name: 'Name (Z - A)' },
        { mode: 'rank', direction: 1, name: 'Rank (High - Low)' },
        { mode: 'rank', direction: -1, name: 'Rank (Low - High)' },
        { mode: 'role', direction: 1, name: 'Role (A - Z)' },
        { mode: 'role', direction: -1, name: 'Role (Z - A)' }
    ];
    groupByUnit: boolean = false;
    showUnitGroups: boolean = false;
    groupsExpanded: boolean = true;
    viewModes = [
        { mode: 'all', name: 'All', icon: 'people_outline' },
        { mode: 'coc', name: 'My CoC', icon: 'people' },
        { mode: 'unit', name: 'My Unit', icon: 'person' }
    ];
    viewMode: string = 'all';
    private filterSubject = new Subject<string>();
    private urlState = new UrlQueryState();

    private onReceiveAccountUpdate = () => {
        this.getMembers();
    };

    ngOnInit(): void {
        this.restoreUrlState();
        this.allHub.connect();
        this.allHub.on('ReceiveAccountUpdate', this.onReceiveAccountUpdate);
        this.allHub.reconnected$.pipe(takeUntil(this.destroy$)).subscribe({
            next: () => {
                this.getMembers();
            }
        });

        this.getMembers();

        this.unitsService
            .getUnitTree()
            .pipe(first())
            .subscribe({
                next: (unitTreeDataset: UnitTreeDataSet) => {
                    this.unitRoot = unitTreeDataset.combatNodes[0];
                    this.applyUnitGrouping();
                }
            });

        this.filterSubject.pipe(debounceTime(150), distinctUntilChanged(), takeUntil(this.destroy$)).subscribe({
            next: () => {
                this.getMembers();
            }
        });
    }

    private restoreUrlState() {
        this.filterString = this.urlState.string('filter');
        this.pageIndex = this.urlState.number('page', 0);
        this.pageSize = this.urlState.number('size', 15);
        const sort = this.urlState.string('sort', 'name');
        const direction = this.urlState.number('dir', 1);
        const sortDefinition = this.sortDefinitions.find((definition) => definition.mode === sort && definition.direction === direction) ?? this.sortDefinitions[0];
        this.sortMode = sortDefinition.mode;
        this.sortDirection = sortDefinition.direction;
        this.viewMode = this.urlState.oneOf(
            'view',
            this.viewModes.map((mode) => mode.mode),
            'all'
        );
        this.groupByUnit = this.urlState.flag('group');
    }

    getMembers() {
        this.urlState.set({
            filter: this.filterString,
            page: this.pageIndex,
            size: this.pageSize,
            sort: this.sortMode,
            dir: this.sortDirection,
            view: this.viewMode,
            group: this.groupByUnit
        });
        const query = buildQuery(this.filterString);
        let pageIndex = this.pageIndex;
        let pageSize = this.pageSize;
        if (this.groupByUnit) {
            pageIndex = 0;
            pageSize = 500;
        }

        const params = new HttpParams()
            .set('page', pageIndex + 1)
            .set('pageSize', pageSize)
            .set('query', query)
            .set('sortMode', this.sortMode)
            .set('sortDirection', this.sortDirection)
            .set('viewMode', this.viewMode);

        this.membersService
            .getCommandMembers(params)
            .pipe(first())
            .subscribe({
                next: (pagedMembers: PagedResult<Account>) => {
                    this.loaded = true;
                    this.members = pagedMembers.data;
                    this.totalMembers = pagedMembers.totalCount;

                    this.applyUnitGrouping();
                },
                error: () => {
                    this.loaded = true;
                }
            });
    }

    page(pagedEvent: PagedEvent) {
        this.pageIndex = pagedEvent.pageIndex;
        this.pageSize = pagedEvent.pageSize;

        this.getMembers();
    }

    filter() {
        this.filterSubject.next(this.filterString);
    }

    sort(mode: string, direction: number) {
        this.sortMode = mode;
        this.sortDirection = direction;

        this.getMembers();
    }

    changeViewMode(mode: string) {
        this.viewMode = mode;

        this.getMembers();
    }

    toggleGroupByUnit() {
        this.groupByUnit = !this.groupByUnit;

        this.getMembers();
    }

    applyUnitGrouping() {
        this.showUnitGroups = this.groupByUnit && !!this.unitRoot;
        if (this.showUnitGroups) {
            this.groupByUnits();
        }
    }

    groupByUnits() {
        this.setUnitMembers(this.unitRoot);
    }

    trackByMode(index: number, item: { mode: string }): string {
        return item.mode;
    }

    trackBySortName(index: number, item: { name: string }): string {
        return item.name;
    }

    trackByMemberId(_: number, member: Account) {
        return member.id;
    }

    override ngOnDestroy(): void {
        super.ngOnDestroy();
        this.allHub.off('ReceiveAccountUpdate', this.onReceiveAccountUpdate);
        this.allHub.disconnect();
    }

    private setUnitMembers(unit: Unit) {
        unit.memberObjects = this.members.filter((member) => member.unitObject.id === unit.id);

        unit.children.forEach((child) => this.setUnitMembers(child));
    }
}
