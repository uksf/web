import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { MatTooltip } from '@angular/material/tooltip';
import { CdkTextareaAutosize } from '@angular/cdk/text-field';
import { MatIcon } from '@angular/material/icon';
import { TextInputBaseComponent } from './text-input-base.component';

let nextId = 0;

@Component({
    selector: 'app-text-input',
    templateUrl: './text-input.component.html',
    styleUrls: ['./text-input.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [MatTooltip, CdkTextareaAutosize, MatIcon]
})
export class TextInputComponent extends TextInputBaseComponent {
    @Input() name: string | null = null;
    readonly inputId = `text-input-${nextId++}`;

    get labelFloating(): boolean {
        return !this.label || this.focused || this.value.length > 0;
    }
}
