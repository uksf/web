import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { MatTooltip } from '@angular/material/tooltip';
import { CdkTextareaAutosize } from '@angular/cdk/text-field';
import { MatIcon } from '@angular/material/icon';
import { TextInputBaseComponent } from '../text-input/text-input-base.component';

let nextId = 0;

@Component({
    selector: 'app-text-input-boxed',
    templateUrl: './text-input-boxed.component.html',
    styleUrls: ['./text-input-boxed.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [MatTooltip, CdkTextareaAutosize, MatIcon]
})
export class TextInputBoxedComponent extends TextInputBaseComponent {
    @Input() leadingIcon = '';
    readonly inputId = `text-input-boxed-${nextId++}`;
}
