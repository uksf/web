import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { AppSettingsService } from '@app/core/services/app-settings.service';
import { NgForm } from '@angular/forms';
import { JsonPipe } from '@angular/common';

@Component({
    selector: 'app-form-value-debug-template',
    template: '@if (debugForms) {<pre style="margin-top: 10px;">{{ form.value | json }}</pre>}',
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [JsonPipe]
})
export class TemplateFormValueDebugComponent {
    form = inject(NgForm);

    debugForms: boolean = false;

    constructor() {
        const appSettings = inject(AppSettingsService);

        const debugFormsSetting = appSettings.appSetting('debugForms');
        this.debugForms = debugFormsSetting ?? false;
    }
}
