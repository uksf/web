import { Injectable, inject } from '@angular/core';
import { AppSettingsService } from './app-settings.service';

@Injectable({ providedIn: 'root' })
export class UrlService {
    public apiUrl = 'http://localhost:5500';

    constructor() {
        const appSettingsService = inject(AppSettingsService);

        this.apiUrl = appSettingsService.appSetting('apiUrl');
    }
}
