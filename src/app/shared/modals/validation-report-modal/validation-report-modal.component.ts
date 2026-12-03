import { Component, Renderer2, ViewChild, ElementRef, inject, AfterViewChecked, ChangeDetectionStrategy } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogTitle, MatDialogContent, MatDialogActions } from '@angular/material/dialog';
import { ValidationReport } from '@app/shared/models/response';
import { AutofocusStopComponent } from '../../components/elements/autofocus-stop/autofocus-stop.component';
import { CdkScrollable } from '@angular/cdk/scrolling';
import { NgClass } from '@angular/common';
import { MatMiniFabButton, MatButton } from '@angular/material/button';
import { MatTooltip } from '@angular/material/tooltip';
import { MatIcon } from '@angular/material/icon';
import { FlexFillerComponent } from '../../components/elements/flex-filler/flex-filler.component';

export interface ValidationReportModalData {
    title: string;
    messages: ValidationReport[];
}

@Component({
    selector: 'app-validation-report-modal',
    templateUrl: './validation-report-modal.component.html',
    styleUrls: ['./validation-report-modal.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [AutofocusStopComponent, MatDialogTitle, CdkScrollable, MatDialogContent, NgClass, MatMiniFabButton, MatTooltip, MatIcon, FlexFillerComponent, MatDialogActions, MatButton]
})
export class ValidationReportModalComponent implements AfterViewChecked {
    dialog = inject<MatDialogRef<ValidationReportModalComponent>>(MatDialogRef);
    renderer = inject(Renderer2);
    data = inject<ValidationReportModalData>(MAT_DIALOG_DATA);

    @ViewChild('messageBox') messageBox: ElementRef;
    messages: ValidationReport[];
    title: string;
    message: ValidationReport;
    index = 0;
    private minWidth = 0;
    private minHeight = 0;

    constructor() {
        const data = this.data;

        this.title = data.title;
        this.messages = data.messages;
        this.message = this.messages[0];
    }

    ngAfterViewChecked(): void {
        this.checkSize();
    }

    next() {
        this.index++;
        if (this.index >= this.messages.length) {
            this.index = 0;
        }
        this.message = this.messages[this.index];
        this.checkSize();
    }

    previous() {
        this.index--;
        if (this.index < 0) {
            this.index = this.messages.length - 1;
        }
        this.message = this.messages[this.index];
        this.checkSize();
    }

    checkSize() {
        if (this.messageBox.nativeElement.offsetWidth > this.minWidth) {
            this.minWidth = this.messageBox.nativeElement.offsetWidth;
            this.renderer.setStyle(this.messageBox.nativeElement, 'width', `${this.minWidth}px`);
        }
        if (this.messageBox.nativeElement.offsetHeight > this.minHeight) {
            this.minHeight = this.messageBox.nativeElement.offsetHeight;
            this.renderer.setStyle(this.messageBox.nativeElement, 'height', `${this.minHeight}px`);
        }
    }
}
