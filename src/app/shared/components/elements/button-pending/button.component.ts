import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatProgressSpinner } from '@angular/material/progress-spinner';

@Component({
    selector: 'app-button',
    templateUrl: './button.component.html',
    styleUrls: ['./button.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [MatButton, MatProgressSpinner]
})
export class ButtonComponent {
    @Input() pending = false;
    @Input() disabled = false;
    @Input() secondary = false;
    @Output() clicked = new EventEmitter();

    constructor() {}

    onClick() {
        this.clicked.emit();
    }
}
