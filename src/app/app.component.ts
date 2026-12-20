import { Component, OnDestroy, OnInit, inject, isDevMode, ChangeDetectionStrategy } from '@angular/core';
import { OverlayContainer } from '@angular/cdk/overlay';
import { RouterOutlet } from '@angular/router';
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
    private utilityHub = inject(UtilityHubService);

    readonly devMode = isDevMode();

    ngOnInit() {
        this.overlayContainer.getContainerElement().classList.add('uksf-theme');
        this.utilityHub.connect();
    }

    ngOnDestroy() {
        this.utilityHub.disconnect();
    }
}
