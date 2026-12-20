import { AfterViewInit, Component, OnInit, ViewChild, inject, ChangeDetectionStrategy } from '@angular/core';
import { MatChipListbox, MatChipOption, MatChipListboxChange } from '@angular/material/chips';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort, MatSortHeader } from '@angular/material/sort';
import { MatTableDataSource, MatTable, MatColumnDef, MatHeaderCellDef, MatHeaderCell, MatCellDef, MatCell, MatHeaderRowDef, MatHeaderRow, MatRowDef, MatRow } from '@angular/material/table';
import { HttpParams } from '@angular/common/http';
import { MatDialog } from '@angular/material/dialog';
import { MessageModalComponent } from '@app/shared/modals/message-modal/message-modal.component';
import { AdminHubService } from '../../services/admin-hub.service';
import { BasicLog, LogLevel } from '@app/features/admin/models/logging';
import { PagedResult } from '@app/shared/models/paged-result';
import { SortDirection } from '@app/shared/models/sort-direction';
import { DestroyableComponent } from '@app/shared/components';
import { Observable, Subject } from 'rxjs';
import { Clipboard } from '@angular/cdk/clipboard';
import { debounceTime, distinctUntilChanged, first, takeUntil } from 'rxjs/operators';
import { LogsService } from '../../services/logs.service';
import { UrlQueryState } from '@app/shared/utils/url-query-state';
import { DefaultContentAreasComponent } from '../../../../shared/components/content-areas/default-content-areas/default-content-areas.component';
import { MainContentAreaComponent } from '../../../../shared/components/content-areas/main-content-area/main-content-area.component';
import { TextInputBoxedComponent } from '../../../../shared/components/elements/text-input-boxed/text-input-boxed.component';
import { FormsModule } from '@angular/forms';
import { FlexFillerComponent } from '../../../../shared/components/elements/flex-filler/flex-filler.component';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { NgClass, DatePipe } from '@angular/common';

export const ADMIN_LOG_TABLE_IMPORTS = [
    DefaultContentAreasComponent,
    MainContentAreaComponent,
    TextInputBoxedComponent,
    FormsModule,
    FlexFillerComponent,
    MatProgressSpinner,
    MatTable,
    MatSort,
    MatColumnDef,
    MatHeaderCellDef,
    MatHeaderCell,
    MatSortHeader,
    MatCellDef,
    MatCell,
    MatHeaderRowDef,
    MatHeaderRow,
    MatRowDef,
    MatRow,
    MatPaginator,
    DatePipe
];

@Component({
    selector: 'app-admin-logs',
    templateUrl: './admin-logs.component.html',
    styleUrls: ['./admin-logs.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [ADMIN_LOG_TABLE_IMPORTS, MatChipListbox, MatChipOption, NgClass]
})
export class AdminLogsComponent extends DestroyableComponent implements OnInit, AfterViewInit {
    private clipboard = inject(Clipboard);

    @ViewChild(MatPaginator, { static: true }) paginator: MatPaginator;
    @ViewChild(MatSort, { static: true }) sort: MatSort;
    protected logsService: LogsService;
    protected dialog: MatDialog;
    protected adminHub: AdminHubService;
    protected filterSubject = new Subject<string>();
    protected urlState = new UrlQueryState();

    private onReceiveLog = () => {
        this.refreshData();
    };
    filter = '';
    dataLoaded = false;
    logDisplayedColumns = ['timestamp', 'level', 'message'];
    allLevels = [LogLevel.DEBUG, LogLevel.INFO, LogLevel.WARNING, LogLevel.ERROR];
    selectedLevels: LogLevel[] = [];
    datasource: MatTableDataSource<BasicLog> = new MatTableDataSource<BasicLog>();

    constructor() {
        const logsService = inject(LogsService);
        const dialog = inject(MatDialog);
        const adminHub = inject(AdminHubService);

        super();
        this.logsService = logsService;
        this.dialog = dialog;
        this.adminHub = adminHub;
    }

    ngOnInit(): void {
        this.restoreUrlState();
        this.adminHub.connect();
        this.adminHub.on('ReceiveLog', this.onReceiveLog);
        this.adminHub.reconnected$.pipe(takeUntil(this.destroy$)).subscribe({
            next: () => {
                this.refreshData();
            }
        });
    }

    ngAfterViewInit(): void {
        this.paginator.page.pipe(takeUntil(this.destroy$)).subscribe({
            next: () => {
                this.refreshData();
            }
        });
        this.sort.sortChange.pipe(takeUntil(this.destroy$)).subscribe({
            next: () => {
                this.refreshData();
            }
        });
        this.filterSubject.pipe(debounceTime(150), distinctUntilChanged(), takeUntil(this.destroy$)).subscribe({
            next: () => {
                this.refreshData();
            }
        });
        this.refreshData();
    }

    override ngOnDestroy(): void {
        super.ngOnDestroy();
        this.adminHub.off('ReceiveLog', this.onReceiveLog);
        this.adminHub.disconnect();
    }

    protected fetchLogs(params: HttpParams): Observable<PagedResult<BasicLog>> {
        return this.logsService.getBasicLogs(params);
    }

    refreshData() {
        const params = this.buildParams();
        this.fetchLogs(params)
            .pipe(first())
            .subscribe({
                next: (pagedResult: PagedResult<BasicLog>) => {
                    this.dataLoaded = true;
                    this.paginator.length = pagedResult.totalCount;
                    this.datasource.data = pagedResult.data;
                }
            });
    }

    applyFilter(filterValue: string) {
        this.filter = filterValue.trim().toLowerCase();
        this.filterSubject.next(this.filter);
    }

    onLevelSelectionChange(change: MatChipListboxChange) {
        this.selectedLevels = change.value;
        this.paginator.pageIndex = 0;
        this.refreshData();
    }

    openMessageDialog(message) {
        this.dialog.open(MessageModalComponent, {
            data: { message: message }
        });
    }

    copyToClipboard(text: string) {
        this.clipboard.copy(text);
    }

    protected restoreUrlState() {
        this.filter = this.urlState.string('filter');
        this.paginator.pageIndex = this.urlState.number('page', 0);
        this.paginator.pageSize = this.urlState.number('size', 25);
        const sortField = this.urlState.string('sort');
        const sortDirection = this.urlState.oneOf('dir', ['', 'asc', 'desc'] as const, '');
        if (sortField && sortDirection) {
            this.sort.active = sortField;
            this.sort.direction = sortDirection;
        }
        const levels = this.urlState.list('levels');
        this.selectedLevels = this.allLevels.filter((level) => levels.includes(this.levelToString(level)));
    }

    protected writeUrlState() {
        this.urlState.set({
            filter: this.filter,
            page: this.paginator.pageIndex,
            size: this.paginator.pageSize,
            sort: this.sort.direction ? this.sort.active : null,
            dir: this.sort.direction,
            levels: this.selectedLevels.map((level) => this.levelToString(level))
        });
    }

    buildParams(): HttpParams {
        this.writeUrlState();
        let params = new HttpParams()
            .set('page', String(this.paginator.pageIndex + 1))
            .set('pageSize', String(this.paginator.pageSize))
            .set('sortDirection', String(this.sort.direction === 'asc' ? SortDirection.ASCENDING : SortDirection.DESCENDING))
            .set('sortField', this.sort.active === undefined ? 'timestamp' : this.sort.active)
            .set('filter', this.filter);

        if (this.selectedLevels.length > 0 && this.selectedLevels.length < this.allLevels.length) {
            params = params.set('levels', this.selectedLevels.map((l) => this.levelToString(l)).join(','));
        }

        return params;
    }

    levelToString(level: LogLevel) {
        switch (level) {
            case LogLevel.DEBUG:
                return 'DEBUG';
            case LogLevel.INFO:
                return 'INFO';
            case LogLevel.WARNING:
                return 'WARNING';
            case LogLevel.ERROR:
                return 'ERROR';
        }
    }

    levelClass(level: LogLevel) {
        switch (level) {
            case LogLevel.ERROR:
                return 'log-level-error';
            case LogLevel.WARNING:
                return 'log-level-warning';
            default:
                return '';
        }
    }
}
