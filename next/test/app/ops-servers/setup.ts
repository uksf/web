import type { Page } from '@playwright/test';
import { mockApi, type Role } from '../mock-api';
import { fixedNow, serversHandlers, type Call, type ServersMock } from './servers-fixtures';

const roleClaim = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';
export type Who = 'admin' | 'servers' | 'member';

export async function openServers(page: Page, who: Who = 'admin', options: ServersMock = {}, path = '/operations/servers') {
    const calls: Call[] = [];
    await page.clock.setFixedTime(fixedNow);
    const role: Role = who === 'admin' ? 'admin' : 'member';
    const claims = who === 'servers' ? { [roleClaim]: ['SERVERS'] } : undefined;
    const mock = await mockApi(page, { role, claims, extra: serversHandlers(options, calls) });
    await page.goto(path);
    return { calls, hubs: mock.hubs, requests: mock.calls };
}
