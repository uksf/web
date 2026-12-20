import { Injectable } from '@angular/core';
import { HubServiceBase } from './hub-service-base';

@Injectable({ providedIn: 'root' })
export class AccountHubService extends HubServiceBase {
    protected readonly endpoint = 'account';
}
