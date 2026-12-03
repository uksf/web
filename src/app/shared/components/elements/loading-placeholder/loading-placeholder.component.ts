import { Component, ContentChild, Input, TemplateRef, ChangeDetectionStrategy } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';

@Component({
    selector: 'app-loading-placeholder',
    templateUrl: './loading-placeholder.component.html',
    styleUrls: ['./loading-placeholder.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [NgTemplateOutlet]
})
export class LoadingPlaceholderComponent {
    @Input('width') width: string = '64px';
    @Input('height') height: string = '16px';
    @Input('loading') loading: boolean = true;
    @ContentChild('element', { static: false }) elementTemplateRef: TemplateRef<unknown>;

    constructor() {}
}
