import type { Page } from '@playwright/test';
import { getResponse, http, HttpResponse, type RequestHandler } from 'msw';
import { MockHubs } from './mock-hubs';

export const apiUrl = 'http://localhost:5500';
export type Role = 'guest' | 'applicant' | 'member' | 'admin';

const roleClaim = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';
const roles: Record<Role, string[]> = {
    guest: [], applicant: [], member: [],
    admin: ['SUPERADMIN', 'ADMIN', 'COMMAND', 'NCO', 'PERSONNEL', 'RECRUITER', 'RECRUITER_LEAD', 'SERVERS', 'TESTER']
};

export function token(role: Role, extra: Record<string, unknown> = {}): string {
    const payload = Buffer.from(JSON.stringify({ [roleClaim]: roles[role], ...extra })).toString('base64url');
    return `header.${payload}.signature`;
}

export const accounts: Record<Exclude<Role, 'guest'>, Record<string, unknown>> = {
    member: { id: 'member-1', membershipState: 2, displayName: 'SqnLdr.Hartley.J', firstname: 'James', lastname: 'Hartley', email: 'james.hartley@example.com' },
    admin: { id: 'admin-1', membershipState: 2, displayName: 'SqnLdr.Hartley.J', firstname: 'James', lastname: 'Hartley', email: 'james.hartley@example.com' },
    applicant: { id: 'applicant-1', membershipState: 1, displayName: 'Mercer.T', firstname: 'Tom', lastname: 'Mercer', email: 'tom.mercer@example.com', application: { state: 2, dateCreated: '2026-11-02T10:00:00Z' } }
};

export const notificationsAt = (now: number) => {
    const minutes = (count: number) => new Date(now - count * 60_000).toISOString();
    return [
        { id: 'n1', icon: 'add_circle', message: 'Lt.Varley.M requires your review on a promotion request for Pte.Kowalski.J', link: '/command/requests', read: false, timestamp: minutes(4) },
        { id: 'n2', icon: 'comment', message: "Sgt.Thackeray.B replied to a comment on Tom Mercer's application", link: '/recruitment/applicant-1', read: false, timestamp: minutes(60) },
        { id: 'n3', icon: 'group_add', message: "Tom Mercer's application was accepted by Sgt.Thackeray.B", link: '/recruitment/applicant-1', read: true, timestamp: minutes(180) },
        { id: 'n4', icon: 'event_busy', message: 'Your review on an LOA request for Pte.Wren.B was overridden by Maj.Ashworth.R', link: null, read: true, timestamp: minutes(60 * 26) },
        { id: 'n5', icon: 'stars', message: 'You have been assigned as Commanding Officer JSFAW. Please change your TeamSpeak and Arma name to SqnLdr.Hartley.J', link: null, read: true, timestamp: minutes(60 * 24 * 5) }
    ];
};

export const notifications = notificationsAt(Date.now());

export const onlineAccounts = {
    commanders: [{ displayName: 'SqnLdr.Hartley.J' }, { displayName: 'WO2.Kendrick.D' }],
    recruiters: [{ displayName: 'Sgt.Thackeray.B' }],
    members: [{ displayName: 'Cpl.Whitlock.S' }, { displayName: 'LCpl.Fairbairn.G' }, { displayName: 'Pte.Ellingham.O' }, { displayName: 'Pte.Kowalski.J' }],
    guests: [{ displayName: 'Mercer' }]
};

export type MockOptions = { role: Role; claims?: Record<string, unknown>; notifications?: unknown[]; online?: unknown; discord?: unknown; instagram?: unknown[]; version?: string; extra?: RequestHandler[] };

export function handlers(options: MockOptions, hubs = new MockHubs()): RequestHandler[] {
    const account = options.role === 'guest' ? null : accounts[options.role];
    let list = [...(options.notifications ?? notifications)] as { id: string }[];
    let current = token(options.role, options.claims);
    return [
        ...(options.extra ?? []),
        http.post(`${apiUrl}/hub/:endpoint/negotiate`, ({ request }) => HttpResponse.json(hubs.negotiate(request.url))),
        http.get(`${apiUrl}/auth/refresh`, () => account ? HttpResponse.json({ token: current }) : new HttpResponse(null, { status: 401 })),
        http.get(`${apiUrl}/accounts`, () => account ? HttpResponse.json(account) : new HttpResponse(null, { status: 401 })),
        http.get(`${apiUrl}/notifications`, () => HttpResponse.json(list)),
        http.post(`${apiUrl}/notifications/read`, () => new HttpResponse(null, { status: 200 })),
        http.post(`${apiUrl}/notifications/clear`, async ({ request }) => {
            const body = await request.json() as { notifications: { id: string }[] };
            const ids = body.notifications.map(item => item.id);
            list = list.filter(item => !ids.includes(item.id));
            return new HttpResponse(null, { status: 200 });
        }),
        http.get(`${apiUrl}/feedback-captures/allowed`, () => HttpResponse.json({ allowed: false })),
        http.get(`${apiUrl}/version`, () => HttpResponse.json(options.version ?? '12')),
        http.get(`${apiUrl}/teamspeak/onlineAccounts`, () => HttpResponse.json(options.online ?? onlineAccounts)),
        http.get(`${apiUrl}/discord/online`, () => HttpResponse.json(options.discord ?? { available: true, onlineCount: 23 })),
        http.get(`${apiUrl}/instagram`, () => HttpResponse.json(options.instagram ?? [])),
        http.get(`${apiUrl}/accounts/active`, () => HttpResponse.json([])),
        http.get(`${apiUrl}/accounts/training`, ({ request }) => HttpResponse.json(
            new URL(request.url).searchParams.getAll('ids').map(id => ({ id, trainings: [] }))
        )),
        http.get(`${apiUrl}/accounts/roster`, () => HttpResponse.json([])),
        http.get(`${apiUrl}/accounts/:id`, ({ params }) => HttpResponse.json({ id: params.id, displayName: 'SqnLdr.Hartley.J' })),
        http.post(`${apiUrl}/auth/impersonate/stop`, () => HttpResponse.json({ token: current = token('admin') })),
        http.post(`${apiUrl}/auth/login`, () => HttpResponse.json({ token: token('member') }))
    ];
}

const corsFor = (origin: string) => ({ 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true', 'access-control-allow-headers': 'authorization, content-type, x-requested-with, x-signalr-user-agent, hub-connection-id', 'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE' });

export async function mockApi(page: Page, options: MockOptions): Promise<{ calls: string[]; hubs: MockHubs }> {
    const hubs = new MockHubs();
    await hubs.attach(page, apiUrl);
    const active = handlers(options, hubs);
    const calls: string[] = [];
    if (options.role !== 'guest') await page.addInitScript(value => window.localStorage.setItem('access_token', value), token(options.role, options.claims));
    await page.route(`${apiUrl}/**`, async route => {
        const request = route.request();
        const cors = corsFor(request.headers()['origin'] ?? '*');
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        calls.push(`${request.method()} ${new URL(request.url()).pathname}`);
        const body = request.postDataBuffer();
        const response = await getResponse(active, new Request(request.url(), { method: request.method(), headers: request.headers(), body: body && request.method() !== 'GET' ? new Uint8Array(body) : undefined }));
        if (!response) return route.fulfill({ status: 404, headers: cors, body: '' });
        return route.fulfill({ status: response.status, headers: { ...Object.fromEntries(response.headers), ...cors }, body: Buffer.from(await response.arrayBuffer()) });
    });
    return { calls, hubs };
}
