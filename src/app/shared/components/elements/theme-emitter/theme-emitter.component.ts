import { AfterViewInit, Component, ElementRef, ViewChild, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'app-theme-emitter',
    templateUrl: './theme-emitter.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./theme-emitter.component.scss']
})
export class ThemeEmitterComponent implements AfterViewInit {
    @ViewChild('foreground') foregroundElement: ElementRef;
    @ViewChild('primary') primaryElement: ElementRef;
    @ViewChild('primaryContrast') primaryContrastElement: ElementRef;
    @ViewChild('accent') accentElement: ElementRef;
    @ViewChild('warn') warnElement: ElementRef;
    @ViewChild('warnContrast') warnContrastElement: ElementRef;
    foregroundColor: string;
    primaryColor: string;
    primaryContrastColor: string;
    accentColor: string;
    warnColor: string;
    warnContrastColor: string;

    constructor() {}

    ngAfterViewInit() {
        this.foregroundColor = getComputedStyle(this.foregroundElement.nativeElement).color;
        this.primaryColor = getComputedStyle(this.primaryElement.nativeElement).color;
        this.primaryContrastColor = getComputedStyle(this.primaryContrastElement.nativeElement).color;
        this.accentColor = getComputedStyle(this.accentElement.nativeElement).color;
        this.warnColor = getComputedStyle(this.primaryElement.nativeElement).color;
        this.warnContrastColor = getComputedStyle(this.warnContrastElement.nativeElement).color;
    }
}
