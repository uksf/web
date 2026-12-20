import { APP_INITIALIZER, ApplicationConfig, ENVIRONMENT_INITIALIZER, inject, Injectable, Injector, provideZoneChangeDetection } from '@angular/core';
import { DefaultUrlSerializer, provideRouter, UrlSerializer, UrlTree } from '@angular/router';
import { provideHttpClient, withInterceptors, withInterceptorsFromDi, withXhr } from '@angular/common/http';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { importProvidersFrom } from '@angular/core';
import { JwtModule } from '@auth0/angular-jwt';
import { NgxPermissionsModule } from 'ngx-permissions';
import { MarkdownModule } from 'ngx-markdown';
import { provideQuillConfig } from 'ngx-quill/config';
import { MAT_DATE_LOCALE, provideNativeDateAdapter } from '@angular/material/core';
import { MAT_DIALOG_DEFAULT_OPTIONS } from '@angular/material/dialog';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS } from '@angular/material/form-field';

import { appRoutes } from './app.routes';
import { setAppInjector } from './login-redirect';
import { jwtAllowedDomains } from '@app/core/services/authentication/jwt-allowed-domains';
import { AppSettingsService } from '@app/core/services/app-settings.service';
import { PermissionsService } from '@app/core/services/permissions.service';
import { authHttpInterceptor } from '@app/core/services/authentication/auth-http-interceptor';
import { CountryPickerService } from '@app/shared/services/country-picker/country-picker.service';

export function initApp(appSettingsService: AppSettingsService, injector: Injector, countryPickerService: CountryPickerService) {
    return () => {
        countryPickerService.load().then();
        return appSettingsService.loadAppSettings().then(() => {
            const permissionsService = injector.get(PermissionsService);
            return permissionsService.refresh();
        });
    };
}

export function tokenGetter() {
    return sessionStorage.getItem('access_token');
}

@Injectable()
export class LowerCaseUrlSerializer extends DefaultUrlSerializer {
    parse(url: string): UrlTree {
        return super.parse(url.toLowerCase());
    }
}

export const appConfig: ApplicationConfig = {
    providers: [
        provideZoneChangeDetection({ eventCoalescing: true }),
        provideRouter(appRoutes),
        provideHttpClient(withXhr(), withInterceptors([authHttpInterceptor]), withInterceptorsFromDi()),
        provideAnimationsAsync(),
        provideNativeDateAdapter(),
        importProvidersFrom(
            JwtModule.forRoot({
                config: {
                    tokenGetter: tokenGetter,
                    allowedDomains: jwtAllowedDomains
                }
            }),
            NgxPermissionsModule.forRoot(),
            MarkdownModule.forRoot()
        ),
        provideQuillConfig({}),
        {
            provide: APP_INITIALIZER,
            useFactory: initApp,
            deps: [AppSettingsService, Injector, CountryPickerService],
            multi: true
        },
        {
            provide: ENVIRONMENT_INITIALIZER,
            useFactory: () => {
                const injector = inject(Injector);
                return () => setAppInjector(injector);
            },
            multi: true
        },
        { provide: MAT_DATE_LOCALE, useValue: 'en-GB' },
        { provide: MAT_DIALOG_DEFAULT_OPTIONS, useValue: { autoFocus: 'first-tabbable' } },
        { provide: MAT_FORM_FIELD_DEFAULT_OPTIONS, useValue: { subscriptSizing: 'dynamic' } },
        { provide: UrlSerializer, useClass: LowerCaseUrlSerializer }
    ]
};
