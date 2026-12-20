import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { UrlService } from '../url.service';
import { SessionService } from './session.service';
import { AccountService } from '../account.service';
import { JwtHelperService } from '@auth0/angular-jwt';
import { CreateAccount } from '@app/shared/models/account';
import { PasskeyCredential } from './passkey.service';

export interface TokenResponse {
    token: string;
}

@Injectable({ providedIn: 'root' })
export class AuthenticationService {
    private httpClient = inject(HttpClient);
    private urls = inject(UrlService);
    private sessionService = inject(SessionService);
    private accountService = inject(AccountService);
    private jwtHelperService = inject(JwtHelperService);

    private impersonatingUserIdClaimKey = 'impersonator';

    public login(email: string, password: string, stayLogged: boolean): Observable<TokenResponse> {
        const body = { email, password };
        return this.httpClient.post<TokenResponse>(`${this.urls.apiUrl}/auth/login`, body).pipe(
            tap((response) => {
                this.sessionService.setSessionToken(response.token);
                if (stayLogged) {
                    this.sessionService.setStorageToken();
                }
            })
        );
    }

    public loginWithPasskey(passkey: PasskeyCredential, stayLogged: boolean): Observable<TokenResponse> {
        return this.httpClient.post<TokenResponse>(`${this.urls.apiUrl}/auth/passkey`, passkey).pipe(
            tap((response) => {
                this.sessionService.setSessionToken(response.token);
                if (stayLogged) {
                    this.sessionService.setStorageToken();
                }
            })
        );
    }

    public logout(): void {
        this.sessionService.removeTokens();
        this.accountService.clear();
    }

    public requestPasswordReset(email: string): Observable<void> {
        const body = { email };
        return this.httpClient.post<void>(`${this.urls.apiUrl}/auth/passwordReset`, body);
    }

    public passwordReset(email: string, password: string, resetPasswordCode: string, stayLogged: boolean): Observable<TokenResponse> {
        const body = { email, password };
        return this.httpClient.post<TokenResponse>(`${this.urls.apiUrl}/auth/passwordReset/${resetPasswordCode}`, body).pipe(
            tap((response) => {
                this.sessionService.setSessionToken(response.token);
                if (stayLogged) {
                    this.sessionService.setStorageToken();
                }
            })
        );
    }

    public refresh(): Observable<TokenResponse> {
        return this.httpClient.get<TokenResponse>(`${this.urls.apiUrl}/auth/refresh`).pipe(
            tap((response) => {
                this.sessionService.setSessionToken(response.token);
                if (this.sessionService.hasStorageToken()) {
                    this.sessionService.setStorageToken();
                }
            })
        );
    }

    public createAccount(createAccountBody: CreateAccount): Observable<TokenResponse> {
        return this.httpClient
            .post<TokenResponse>(this.urls.apiUrl + '/accounts/create', createAccountBody, {
                headers: new HttpHeaders({ 'Content-Type': 'application/json' })
            })
            .pipe(
                tap((response) => {
                    this.sessionService.setSessionToken(response.token);
                    this.sessionService.setStorageToken();
                })
            );
    }

    public impersonate(accountId: string): Observable<TokenResponse> {
        return this.httpClient.get<TokenResponse>(`${this.urls.apiUrl}/auth/impersonate?accountId=${accountId}`).pipe(
            tap((response) => {
                this.sessionService.setSessionToken(response.token);
                this.sessionService.setStorageToken();
            })
        );
    }

    public isImpersonated() {
        const jwtData = this.jwtHelperService.decodeToken(this.sessionService.getSessionToken());
        const impersonatingUserId: string = jwtData[this.impersonatingUserIdClaimKey];
        return !!impersonatingUserId;
    }
}
