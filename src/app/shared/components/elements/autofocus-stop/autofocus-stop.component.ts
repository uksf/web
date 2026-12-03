import { Component, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'app-autofocus-stop',
    changeDetection: ChangeDetectionStrategy.Eager,
    template: '<div style="max-width: 0; max-height: 0; overflow: hidden;"><input /></div>'
})
export class AutofocusStopComponent {
    constructor() {}
}
