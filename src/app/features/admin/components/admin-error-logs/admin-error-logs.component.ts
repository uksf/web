import { Component, ChangeDetectionStrategy } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { MatTableDataSource } from '@angular/material/table';
import { Observable } from 'rxjs';
import { ErrorLog } from '@app/features/admin/models/logging';
import { PagedResult } from '@app/shared/models/paged-result';
import { ADMIN_LOG_TABLE_IMPORTS, AdminLogsComponent } from '../admin-logs/admin-logs.component';

@Component({
    selector: 'app-admin-error-logs',
    templateUrl: './admin-error-logs.component.html',
    styleUrls: ['./admin-error-logs.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [ADMIN_LOG_TABLE_IMPORTS]
})
export class AdminErrorLogsComponent extends AdminLogsComponent {
    errorLogDisplayedColumns = ['timestamp', 'statusCode', 'method', 'url', 'endpointName', 'userId', 'name', 'message', 'exception'];
    override datasource: MatTableDataSource<ErrorLog> = new MatTableDataSource<ErrorLog>();

    protected override fetchLogs(params: HttpParams): Observable<PagedResult<ErrorLog>> {
        return this.logsService.getErrorLogs(params);
    }
}
