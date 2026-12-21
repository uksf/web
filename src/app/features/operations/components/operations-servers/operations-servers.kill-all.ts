import { MatDialog } from '@angular/material/dialog';
import { first } from 'rxjs/operators';
import { ConfirmationModalComponent } from '@app/shared/modals/confirmation-modal/confirmation-modal.component';
import { GameServer } from '../../models/game-server';
import { GameServersService } from '../../services/game-servers.service';
import { isServerSaving, killAllConfirmationMessage } from './operations-servers.helpers';

export function killAllAfterConfirmation(service: GameServersService, dialog: MatDialog, servers: GameServer[], onError: (error: unknown) => void) {
    service
        .killAllTargets()
        .pipe(first())
        .subscribe({
            next: (targets) => {
                const confirmDataLoss = (servers ?? []).some(isServerSaving);
                dialog
                    .open(ConfirmationModalComponent, { data: { message: killAllConfirmationMessage(servers, targets.length) } })
                    .afterClosed()
                    .pipe(first())
                    .subscribe({
                        next: (result) => {
                            if (result) {
                                service.killAllServers(targets, confirmDataLoss).pipe(first()).subscribe({ error: onError });
                            }
                        }
                    });
            },
            error: onError
        });
}
