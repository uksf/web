import { Component, ChangeDetectionStrategy } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { MatTableDataSource } from '@angular/material/table';
import { Observable } from 'rxjs';
import { AuditLog } from '@app/features/admin/models/logging';
import { PagedResult } from '@app/shared/models/paged-result';
import { ADMIN_LOG_TABLE_IMPORTS, AdminLogsComponent } from '../admin-logs/admin-logs.component';

@Component({
    selector: 'app-admin-audit-logs',
    templateUrl: './admin-audit-logs.component.html',
    styleUrls: ['./admin-audit-logs.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [ADMIN_LOG_TABLE_IMPORTS]
})
export class AdminAuditLogsComponent extends AdminLogsComponent {
    auditLogDisplayedColumns = ['timestamp', 'who', 'message'];
    override datasource: MatTableDataSource<AuditLog> = new MatTableDataSource<AuditLog>();

    protected override fetchLogs(params: HttpParams): Observable<PagedResult<AuditLog>> {
        return this.logsService.getAuditLogs(params);
    }
}
