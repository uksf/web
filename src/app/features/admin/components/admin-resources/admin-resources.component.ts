import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { DefaultContentAreasComponent } from '@app/shared/components/content-areas/default-content-areas/default-content-areas.component';
import { FullContentAreaComponent } from '@app/shared/components/content-areas/full-content-area/full-content-area.component';
import { ResourcesLiveComponent } from './resources-live.component';
import { ResourcesHistoryComponent } from './resources-history.component';

@Component({
    selector: 'app-admin-resources',
    template: `<app-default-content-areas>
        <app-full-content-area>
            <div class="resources-page">
                <mat-button-toggle-group [value]="mode()" (change)="mode.set($event.value)" aria-label="Resource view">
                    <mat-button-toggle value="live">Live</mat-button-toggle>
                    <mat-button-toggle value="history">History</mat-button-toggle>
                </mat-button-toggle-group>
                @if (mode() === 'live') {
                    <app-resources-live></app-resources-live>
                } @else {
                    <app-resources-history></app-resources-history>
                }
            </div>
        </app-full-content-area>
    </app-default-content-areas>`,
    styleUrls: ['./admin-resources.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [DefaultContentAreasComponent, FullContentAreaComponent, MatButtonToggleGroup, MatButtonToggle, ResourcesLiveComponent, ResourcesHistoryComponent]
})
export class AdminResourcesComponent {
    mode = signal<'live' | 'history'>('live');
}
