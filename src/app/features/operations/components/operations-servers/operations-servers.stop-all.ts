import { finalize, first } from 'rxjs/operators';
import { ConfirmationModalComponent } from '@app/shared/modals/confirmation-modal/confirmation-modal.component';
import { MessageModalComponent } from '@app/shared/modals/message-modal/message-modal.component';
import { GameServer, NotStoppedGameServer, StopAllServersResponse } from '../../models/game-server';
import { ServerControlHost } from './operations-servers-controls';
import { showUploadError } from './operations-servers-upload';
import { isServerStopping } from './operations-servers.helpers';

export interface StopAllHost extends ServerControlHost {
    stoppingAll: boolean;
}

export function serversToStop(servers: GameServer[]): GameServer[] {
    return (servers ?? []).filter((server) => server.status.running && !!server.status.currentMissionSessionId && !isServerStopping(server));
}

export function stopAllAfterConfirmation(host: StopAllHost): void {
    host.dialog
        .open(ConfirmationModalComponent, { data: { message: stopAllConfirmationMessage(serversToStop(host.servers)) } })
        .afterClosed()
        .pipe(first())
        .subscribe({
            next: (result) => {
                if (result) {
                    runStopAll(host);
                }
            }
        });
}

function runStopAll(host: StopAllHost): void {
    host.stoppingAll = true;
    host.gameServersService
        .stopAllServers()
        .pipe(
            first(),
            finalize(() => {
                host.stoppingAll = false;
            })
        )
        .subscribe({
            next: (response) => showStopAllResult(host, response),
            error: (error) => showUploadError(host, error)
        });
}

function showStopAllResult(host: StopAllHost, { stopped, notStopped }: StopAllServersResponse): void {
    if (notStopped.length > 0) {
        host.dialog.open(MessageModalComponent, { data: { message: notStoppedMessage(notStopped) } });
    } else if (stopped.length === 0) {
        host.dialog.open(MessageModalComponent, { data: { message: 'No server was stopped' } });
    }
}

function stopAllConfirmationMessage(servers: GameServer[]): string {
    return `Are you sure you want to stop these servers?\n\n${servers.map(serverWithPlayers).join('\n')}`;
}

function serverWithPlayers({ name, status }: GameServer): string {
    const count = status.players.length;
    if (count === 0) {
        return name;
    }
    return `${name} (${count} ${count === 1 ? 'player' : 'players'})`;
}

function notStoppedMessage(notStopped: NotStoppedGameServer[]): string {
    return `These servers were not stopped:\n\n${notStopped.map(({ name, reason }) => `${name}: ${reason}`).join('\n')}`;
}
