import { Component, OnDestroy, OnInit, PLATFORM_ID, inject, isDevMode, ChangeDetectionStrategy } from '@angular/core';
import { OverlayContainer } from '@angular/cdk/overlay';
import { isPlatformBrowser } from '@angular/common';
import { MatDialog } from '@angular/material/dialog';
import { RouterOutlet } from '@angular/router';
import { ConfirmationModalComponent } from '@app/shared/modals/confirmation-modal/confirmation-modal.component';
import { UtilityHubService } from '@app/core/services/utility-hub.service';
import { HeaderBarComponent } from '@app/core/components/header-bar/header-bar.component';
import { SideBarComponent } from '@app/core/components/side-bar/side-bar.component';
import { FooterBarComponent } from '@app/core/components/footer-bar/footer-bar.component';
import { PermissionPreviewComponent } from '@app/shared/components/permission-preview/permission-preview.component';

@Component({
    selector: 'app-root',
    templateUrl: './app.component.html',
    styleUrls: ['./app.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [RouterOutlet, HeaderBarComponent, SideBarComponent, FooterBarComponent, PermissionPreviewComponent]
})
export class AppComponent implements OnInit, OnDestroy {
    private overlayContainer = inject(OverlayContainer);
    private platformId = inject(PLATFORM_ID);
    private dialog = inject(MatDialog);
    private utilityHub = inject(UtilityHubService);

    readonly devMode = isDevMode();

    ngOnInit() {
        this.overlayContainer.getContainerElement().classList.add('uksf-theme');

        this.checkBrowser();
        this.utilityHub.connect();
    }

    ngOnDestroy() {
        this.utilityHub.disconnect();
    }

    checkBrowser() {
        return; // disabled for now

        const chromeWarning = localStorage.getItem('chromeWarning');
        if (chromeWarning && chromeWarning === 'dismissed') {
            return;
        }

        const isBrowser = isPlatformBrowser(this.platformId);
        if (!isBrowser) {
            return;
        }
        const tempWindow = isBrowser ? window : null;
        const userAgent = isBrowser ? tempWindow.navigator.userAgent.toLowerCase() : null;
        if (!/webkit/.test(userAgent) || !/chrome/.test(userAgent) || /msie|trident|edge/.test(userAgent)) {
            // is not chrome
            this.dialog
                .open(ConfirmationModalComponent, {
                    data: {
                        message:
                            "It looks like you're using a browser other than Chrome.\nWe have had some users experience issues on other browsers, and as such we recommend using Chrome.\n\nBy pressing 'Dismiss', this message will not appear again",
                        button: 'Dismiss'
                    }
                })
                .afterClosed()
                .subscribe({
                    next: (result) => {
                        if (result) {
                            localStorage.setItem('chromeWarning', 'dismissed');
                        }
                    }
                });
        } else {
            localStorage.setItem('chromeWarning', 'dismissed');
        }
    }
}
