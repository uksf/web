import { Component, OnInit, Output, EventEmitter, inject, ChangeDetectionStrategy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { first } from 'rxjs/operators';
import { UrlService } from '@app/core/services/url.service';
import { startSteamConnection } from '@app/core/services/steam-connection';
import { MatDialog } from '@angular/material/dialog';
import { MessageModalComponent } from '@app/shared/modals/message-modal/message-modal.component';
import { AccountService } from '@app/core/services/account.service';
import { Router, ActivatedRoute } from '@angular/router';
import { ConfirmationModalComponent } from '@app/shared/modals/confirmation-modal/confirmation-modal.component';
import { ProfileService } from '@app/features/profile/services/profile.service';
import { MatCard } from '@angular/material/card';
import { FlexFillerComponent } from '../../../../shared/components/elements/flex-filler/flex-filler.component';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { ConnectTeamspeakComponent } from '../../../../shared/components/teamspeak-connect/teamspeak-connect.component';
import { ButtonComponent } from '../../../../shared/components/elements/button-pending/button.component';

@Component({
    selector: 'app-application-communications',
    templateUrl: './application-communications.component.html',
    styleUrls: ['./application-communications.component.scss', '../application-page/application-page.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [MatCard, FlexFillerComponent, MatProgressSpinner, ConnectTeamspeakComponent, ButtonComponent]
})
export class ApplicationCommunicationsComponent implements OnInit {
    private profileService = inject(ProfileService);
    private http = inject(HttpClient);
    private urls = inject(UrlService);
    dialog = inject(MatDialog);
    private accountService = inject(AccountService);
    private router = inject(Router);
    private route = inject(ActivatedRoute);

    @Output() nextEvent = new EventEmitter();
    mode = 'pending';
    private pendingValidation = false;

    constructor() {
        if (window.location.href.indexOf('steamid=') !== -1) {
            this.pendingValidation = true;
            const id = this.route.snapshot.queryParams['steamid'];
            if (id === 'fail') {
                this.router.navigate(['/application']).then(() => {
                    this.pendingValidation = false;
                    this.checkModes();
                    this.dialog.open(MessageModalComponent, {
                        data: { message: 'Steam failed to connect' }
                    });
                });
            } else {
                const code = this.route.snapshot.queryParams['validation'];
                this.profileService
                    .connectSteam(id, { code: code })
                    .pipe(first())
                    .subscribe({
                        next: () => {
                            this.router.navigate(['/application']).then(() => {
                                this.pendingValidation = false;
                                this.checkModes();
                                this.dialog.open(MessageModalComponent, {
                                    data: { message: 'Steam successfully connected' }
                                });
                            });
                        },
                        error: (error) => {
                            this.router.navigate(['/application']).then(() => {
                                this.pendingValidation = false;
                                this.dialog.open(MessageModalComponent, {
                                    data: { message: error.error }
                                });
                            });
                        }
                    });
            }
        } else if (window.location.href.indexOf('discordid=') !== -1) {
            this.pendingValidation = true;
            const id = this.route.snapshot.queryParams['discordid'];
            if (id === 'fail') {
                this.router.navigate(['/application']).then(() => {
                    this.pendingValidation = false;
                    this.checkModes();
                    this.dialog.open(MessageModalComponent, {
                        data: { message: 'Discord failed to connect' }
                    });
                });
            } else {
                const code = this.route.snapshot.queryParams['validation'];
                const added = this.route.snapshot.queryParams['added'];
                this.profileService
                    .connectDiscord(id, { code: code })
                    .pipe(first())
                    .subscribe({
                        next: () => {
                            this.router.navigate(['/application']).then(() => {
                                this.pendingValidation = false;
                                this.checkModes();
                                if (added === 'true') {
                                    this.dialog.open(MessageModalComponent, {
                                        data: { message: 'Discord successfully connected' }
                                    });
                                } else {
                                    this.dialog
                                        .open(ConfirmationModalComponent, {
                                            data: {
                                                message: "Discord successfully connected\n\nWe were unable to add you to our Discord server.\nPlease join by pressing 'Join Discord'",
                                                button: 'Join Discord'
                                            }
                                        })
                                        .afterClosed()
                                        .pipe(first())
                                        .subscribe({
                                            next: (result) => {
                                                if (result) {
                                                    window.open('https://discord.uk-sf.co.uk', '_blank');
                                                }
                                            }
                                        });
                                }
                            });
                        },
                        error: (error) => {
                            this.router.navigate(['/application']).then(() => {
                                this.pendingValidation = false;
                                this.dialog.open(MessageModalComponent, {
                                    data: { message: error.error }
                                });
                            });
                        }
                    });
            }
        }
    }

    ngOnInit(): void {
        this.checkModes();
    }

    connected() {
        this.checkModes();
    }

    checkModes() {
        if (this.pendingValidation) {
            return;
        }

        if (this.accountService.account) {
            this.accountService
                .getAccount()
                ?.pipe(first())
                .subscribe({
                    next: () => {
                        if (!this.accountService.account.teamspeakIdentities || this.accountService.account.teamspeakIdentities.length === 0) {
                            this.mode = 'teamspeak';
                        } else if (!this.accountService.account.steamname) {
                            this.mode = 'steam';
                        } else if (!this.accountService.account.discordId) {
                            this.mode = 'discord';
                        } else {
                            this.next();
                        }
                    }
                });
        } else {
            this.router.navigate(['/login'], { queryParams: { redirect: 'application' } }).then();
        }
    }

    connectSteam() {
        this.dialog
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
                    if (result) {
                        startSteamConnection(this.http, this.urls.apiUrl, true, (message) => {
                            this.dialog.open(MessageModalComponent, { data: { message } });
                        });
                    }
                }
            });
    }

    connectDiscord() {
        this.dialog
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
                    if (result) {
                        window.location.href = this.urls.apiUrl + '/discordconnection/application';
                    }
                }
            });
    }

    next() {
        this.nextEvent.emit();
    }
}
