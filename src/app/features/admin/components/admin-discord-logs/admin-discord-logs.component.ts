import { Component, ChangeDetectionStrategy } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { MatTableDataSource } from '@angular/material/table';
import { MatChipListbox, MatChipOption, MatChipListboxChange } from '@angular/material/chips';
import { Observable } from 'rxjs';
import { DiscordLog, DiscordUserEventType } from '@app/features/admin/models/logging';
import { PagedResult } from '@app/shared/models/paged-result';
import { ADMIN_LOG_TABLE_IMPORTS, AdminLogsComponent } from '../admin-logs/admin-logs.component';

@Component({
    selector: 'app-admin-discord-logs',
    templateUrl: './admin-discord-logs.component.html',
    styleUrls: ['./admin-discord-logs.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [ADMIN_LOG_TABLE_IMPORTS, MatChipListbox, MatChipOption]
})
export class AdminDiscordLogsComponent extends AdminLogsComponent {
    discordLogDisplayedColumns = ['timestamp', 'discordUserEventType', 'instigatorId', 'instigatorName', 'channelName', 'name', 'message'];
    override datasource: MatTableDataSource<DiscordLog> = new MatTableDataSource<DiscordLog>();
    allEventTypes = [DiscordUserEventType.JOINED, DiscordUserEventType.LEFT, DiscordUserEventType.BANNED, DiscordUserEventType.UNBANNED, DiscordUserEventType.MESSAGE_DELETED];
    selectedEventTypes: DiscordUserEventType[] = [];

    protected override fetchLogs(params: HttpParams): Observable<PagedResult<DiscordLog>> {
        return this.logsService.getDiscordLogs(params);
    }

    onEventTypeSelectionChange(change: MatChipListboxChange) {
        this.selectedEventTypes = change.value;
        this.paginator.pageIndex = 0;
        this.refreshData();
    }

    protected override restoreUrlState() {
        super.restoreUrlState();
        const eventTypes = this.urlState.list('events');
        this.selectedEventTypes = this.allEventTypes.filter((eventType) => eventTypes.includes(this.eventTypeToApiString(eventType)));
    }

    protected override writeUrlState() {
        super.writeUrlState();
        this.urlState.set({ events: this.selectedEventTypes.map((eventType) => this.eventTypeToApiString(eventType)) });
    }

    override buildParams() {
        let params = super.buildParams();

        if (this.selectedEventTypes.length > 0 && this.selectedEventTypes.length < this.allEventTypes.length) {
            params = params.set('eventTypes', this.selectedEventTypes.map((e) => this.eventTypeToApiString(e)).join(','));
        }

        return params;
    }

    eventTypeToString(eventType: DiscordUserEventType) {
        switch (eventType) {
            case DiscordUserEventType.JOINED:
                return 'JOINED';
            case DiscordUserEventType.LEFT:
                return 'LEFT';
            case DiscordUserEventType.BANNED:
                return 'BANNED';
            case DiscordUserEventType.UNBANNED:
                return 'UNBANNED';
            case DiscordUserEventType.MESSAGE_DELETED:
                return 'MESSAGE DELETED';
        }
    }

    private eventTypeToApiString(eventType: DiscordUserEventType): string {
        switch (eventType) {
            case DiscordUserEventType.JOINED:
                return 'Joined';
            case DiscordUserEventType.LEFT:
                return 'Left';
            case DiscordUserEventType.BANNED:
                return 'Banned';
            case DiscordUserEventType.UNBANNED:
                return 'Unbanned';
            case DiscordUserEventType.MESSAGE_DELETED:
                return 'Message_Deleted';
        }
    }
}
