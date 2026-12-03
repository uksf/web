import { Component, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'app-flex-filler',
    template: '',
    changeDetection: ChangeDetectionStrategy.Eager,
    host: {
        '[style.flex]': '1'
    }
})
export class FlexFillerComponent {
    constructor() {}
}
