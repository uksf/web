import '../src/storybook-fonts.css';
import { applicationConfig, moduleMetadata } from '@storybook/angular';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { importProvidersFrom } from '@angular/core';
import { SharedModule } from '../src/app/shared/shared.module';
import { AppSettingsService } from '../src/app/core/services/app-settings.service';

/** @type {import('@storybook/angular').Preview} */
const preview = {
    decorators: [
        applicationConfig({
            providers: [
                importProvidersFrom(BrowserAnimationsModule),
                { provide: AppSettingsService, useValue: { appSetting: () => false } }
            ]
        }),
        moduleMetadata({
            imports: [SharedModule]
        }),
        (story) => ({
            ...story(),
            template: `<div class="uksf-theme" style="padding: 24px; min-height: 100vh; background-color: var(--uksf-background, #121212); color: white;">${story().template || '<story />'}</div>`,
        })
    ],
    parameters: {
        controls: {
            matchers: {
                color: /(background|color)$/i,
                date: /Date$/i
            }
        }
    }
};

export default preview;
