import { MatDialog } from '@angular/material/dialog';
import { first } from 'rxjs/operators';
import { ConfirmationModalComponent } from '@app/shared/modals/confirmation-modal/confirmation-modal.component';
import { MessageModalComponent } from '@app/shared/modals/message-modal/message-modal.component';
import { ValidationReportModalComponent } from '@app/shared/modals/validation-report-modal/validation-report-modal.component';
import { EditServerModsModalComponent } from '../../modals/edit-server-mods-modal/edit-server-mods-modal.component';
import { GameServer, TrackedProcess } from '../../models/game-server';
import { GameServersService } from '../../services/game-servers.service';
import { isServerSaving, killConfirmationMessage } from './operations-servers.helpers';
import { showUploadError } from './operations-servers-upload';

export interface ServerControlHost {
    dialog: MatDialog;
    gameServersService: GameServersService;
    pendingActions: Set<string>;
    servers: GameServer[];
    instanceCount: number;
}

export function stopServer(host: ServerControlHost, server: GameServer): void {
    if (server.status.players.length === 0) {
        runStopServer(host, server);
        return;
    }
    host.dialog
        .open(ConfirmationModalComponent, {
            data: { message: `There are still ${server.status.players.length} players on '${server.name}'. Are you sure you want to stop the server?` }
        })
        .afterClosed()
        .pipe(first())
        .subscribe({
            next: (result) => {
                if (result) {
                    runStopServer(host, server);
                }
            }
        });
}

export function launchServer(host: ServerControlHost, server: GameServer): void {
    host.pendingActions.add(server.id);
    host.gameServersService
        .launchServer(server.id, server.missionSelection.value)
        .pipe(first())
        .subscribe({
            next: () => {
                host.pendingActions.delete(server.id);
            },
            error: (error) => {
                host.pendingActions.delete(server.id);
                if (error.statusCode === 400 && error.detailCode === 1 && error.validation != null) {
                    host.dialog.open(ValidationReportModalComponent, { data: { title: error.error, messages: error.validation.reports } });
                } else {
                    host.dialog.open(MessageModalComponent, { data: { message: error.error } });
                }
            }
        });
}

export function killServer(host: ServerControlHost, server: GameServer): void {
    const confirmDataLoss = isServerSaving(server);
    const seen = copyProcess(server);
    host.dialog
        .open(ConfirmationModalComponent, { data: { message: killConfirmationMessage(server) } })
        .afterClosed()
        .pipe(first())
        .subscribe({
            next: (result) => {
                if (result) {
                    runKillServer(host, server, confirmDataLoss, seen);
                }
            }
        });
}

export function runStopServer(host: ServerControlHost, server: GameServer): void {
    host.pendingActions.add(server.id);
    host.gameServersService
        .stopServer(server.id)
        .pipe(first())
        .subscribe({
            next: () => {
                host.pendingActions.delete(server.id);
            },
            error: (error) => {
                host.pendingActions.delete(server.id);
                showUploadError(host, error);
            }
        });
}

function copyProcess(server: GameServer): TrackedProcess | null {
    const process = server.serverProcess;
    if (!process) return null;
    return { processId: process.processId, startedAt: process.startedAt, bootId: process.bootId ?? null, startTicks: process.startTicks ?? null };
}

export function runKillServer(host: ServerControlHost, server: GameServer, confirmDataLoss: boolean, seen: TrackedProcess | null): void {
    host.pendingActions.add(server.id);
    host.gameServersService
        .killServer(server.id, confirmDataLoss, seen)
        .pipe(first())
        .subscribe({
            next: () => {
                host.pendingActions.delete(server.id);
            },
            error: (error) => {
                host.pendingActions.delete(server.id);
                showUploadError(host, error);
            }
        });
}

export function editServerMods(host: ServerControlHost, event: Event, server: GameServer): void {
    event.stopPropagation();
    host.dialog.open(EditServerModsModalComponent, { data: { server }, panelClass: 'overflow-hidden-dialog' }).afterClosed().pipe(first()).subscribe();
}
