import { Component, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'app-button-hidden-submit',
    changeDetection: ChangeDetectionStrategy.Eager,
    template: '<button type="submit" style="display: none;"></button>'
})
export class ButtonHiddenSubmitComponent {
    constructor() {}
}
