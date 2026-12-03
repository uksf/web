import { Component, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'app-main-content-area',
    templateUrl: './main-content-area.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./main-content-area.component.scss']
})
export class MainContentAreaComponent {
    constructor() {}
}
