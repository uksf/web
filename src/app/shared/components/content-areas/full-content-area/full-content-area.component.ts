import { Component, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'app-full-content-area',
    templateUrl: './full-content-area.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./full-content-area.component.scss']
})
export class FullContentAreaComponent {
    constructor() {}
}
