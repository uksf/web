import { MatDialog } from '@angular/material/dialog';
import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { first } from 'rxjs/operators';
import { AddServerModalComponent } from '../../modals/add-server-modal/add-server-modal.component';
import { ServerLogModalComponent } from '../../modals/server-log-modal/server-log-modal.component';
import { ConfirmationModalComponent } from '@app/shared/modals/confirmation-modal/confirmation-modal.component';
import { MessageModalComponent } from '@app/shared/modals/message-modal/message-modal.component';
import { OrderUpdateRequest } from '@app/shared/models/order-update-request';
import { GameServer } from '../../models/game-server';
import { GameServersService } from '../../services/game-servers.service';

export interface ServerCatalogHost {
    dialog: MatDialog;
    gameServersService: GameServersService;
    servers: GameServer[];
    updatingOrder: boolean;
    openServerLog: (server: GameServer, scrollToLine?: number) => void;
}

export function openServerLogDialog(host: ServerCatalogHost, server: GameServer, scrollToLine?: number): void {
    host.dialog.open(ServerLogModalComponent, {
        data: { server, scrollToLine },
        panelClass: 'rpt-log-dialog',
        backdropClass: 'rpt-log-backdrop',
        width: '95vw',
        maxWidth: '95vw',
        height: '90vh',
        autoFocus: false
    });
}

export function openLogDeepLink(host: ServerCatalogHost, params: Record<string, string>): void {
    if (!params['log'] || !host.servers) {
        return;
    }
    const server = host.servers.find((item) => item.id === params['log']);
    if (!server) {
        return;
    }
    host.openServerLog(server, params['line'] ? parseInt(params['line'], 10) : undefined);
}

export function addServerDialog(host: ServerCatalogHost): void {
    host.dialog.open(AddServerModalComponent, { panelClass: 'no-max-height-dialog' }).afterClosed().pipe(first()).subscribe();
}

export function editServerDialog(host: ServerCatalogHost, event: Event, server: GameServer): void {
    event.stopPropagation();
    host.dialog
        .open(AddServerModalComponent, { data: { server }, panelClass: 'no-max-height-dialog' })
        .afterClosed()
        .pipe(first())
        .subscribe({
            next: (environmentChanged: boolean) => {
                if (environmentChanged) {
                    host.dialog.open(MessageModalComponent, { data: { message: 'Server environment was changed. Selected mods for the server have been reset' } });
                }
            }
        });
}

export function deleteServerDialog(host: ServerCatalogHost, event: Event, server: GameServer): void {
    event.stopPropagation();
    host.dialog
        .open(ConfirmationModalComponent, { data: { message: `Are you sure you want to delete '${server.name}'?` } })
        .afterClosed()
        .pipe(first())
        .subscribe({
            next: (result) => {
                if (result) {
                    host.gameServersService.deleteServer(server.id).pipe(first()).subscribe();
                }
            }
        });
}

export function moveServer(host: ServerCatalogHost, event: CdkDragDrop<string[]>): void {
    if (event.previousIndex === event.currentIndex) {
        return;
    }
    host.updatingOrder = true;
    moveItemInArray(host.servers, event.previousIndex, event.currentIndex);
    const body: OrderUpdateRequest = { previousIndex: event.previousIndex, newIndex: event.currentIndex };
    host.gameServersService
        .updateServerOrder(body)
        .pipe(first())
        .subscribe({
            next: () => {
                host.updatingOrder = false;
            },
            error: () => {
                host.updatingOrder = false;
            }
        });
}
