import { HttpClient } from '@angular/common/http';
import { MatDialog } from '@angular/material/dialog';
import { first } from 'rxjs';
import { startSteamConnection } from '@app/core/services/steam-connection';
import { MessageModalComponent } from '@app/shared/modals/message-modal/message-modal.component';
import { ConfirmationModalComponent } from '@app/shared/modals/confirmation-modal/confirmation-modal.component';

function showSteamError(dialog: MatDialog, message: string): void {
    dialog.open(MessageModalComponent, { data: { message } });
}

export function connectProfileSteam(dialog: MatDialog, http: HttpClient, apiUrl: string): void {
    dialog
        .open(ConfirmationModalComponent, {
            data: {
                message:
                    "By pressing 'Continue' you will be redirected to <b>steamcommunity.com</b> where you will be asked to log in." +
                    '\n\nWe can only see your Steam User ID.' +
                    '\nWe can read no more information about your account than this.',
                button: 'Continue'
            }
        })
        .afterClosed()
        .pipe(first())
        .subscribe({
            next: (result) => {
                if (result) startSteamConnection(http, apiUrl, false, (message) => showSteamError(dialog, message));
            }
        });
}

export function connectProfileDiscord(dialog: MatDialog, apiUrl: string): void {
    dialog
        .open(ConfirmationModalComponent, {
            data: {
                message:
                    "By pressing 'Continue' you will be redirected to <b>discord.com</b> where you will be asked to log in." +
                    '\n\nWe can only see your Discord User ID.' +
                    '\nWe can read no more information about your account than this.' +
                    '\nWe will automatically add you to our Discord server.',
                button: 'Continue'
            }
        })
        .afterClosed()
        .pipe(first())
        .subscribe({
            next: (result) => {
                if (result) window.location.href = apiUrl + '/discordconnection';
            }
        });
}
