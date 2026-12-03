import { Component, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'app-side-content-area',
    templateUrl: './side-content-area.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./side-content-area.component.scss']
})
export class SideContentAreaComponent {
    constructor() {}
}
