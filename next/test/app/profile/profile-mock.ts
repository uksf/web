import type { Page } from '@playwright/test';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { apiUrl, mockApi, type MockOptions } from '../mock-api';

const record = (timestamp: string, occurence: string, notes = '') => ({ timestamp, occurence, notes });

export const hartley = {
    id: 'member-1', membershipState: 2, displayName: 'SqnLdr.Hartley.J', firstname: 'James', lastname: 'Hartley', email: 'james.hartley@example.com', nation: 'GBR',
    rank: 'Squadron Leader', unitAssignment: 'Joint Special Forces Aviation Wing', roleAssignment: 'Commanding Officer JSFAW', steamname: '76561198000000000', discordId: '1234', teamspeakIdentities: [7],
    settings: { notificationsEmail: true, notificationsTeamspeak: true, sr1Enabled: true }, application: { state: 0 },
    serviceRecord: [
        record('2026-03-14T12:00:00Z', 'You have been promoted to Squadron Leader because sustained leadership of JSFAW. Please change your TeamSpeak and Arma name to SqnLdr.Hartley.J'),
        record('2026-03-14T11:00:00Z', 'You have been assigned as a Commanding Officer JSFAW because promoted to lead the wing'),
        record('2025-06-22T12:00:00Z', 'You have been transferred to Joint Special Forces Aviation Wing, UKSF because moving back into JSFAW'),
        record('2023-11-18T12:00:00Z', 'You have been promoted to Flight Lieutenant because officer selection passed. Please change your TeamSpeak and Arma name to FltLt.Hartley.J'),
        record('2022-07-09T12:00:00Z', 'You have been transferred to Combat Ready, Joint Special Forces Aviation Wing because passed RAF Cranwell'),
        record('2022-04-02T12:00:00Z', 'You have been transferred to RAF Cranwell because accepted for aviation training'),
        record('2022-01-15T12:00:00Z', 'You have been transferred to Air Troop, Sabre Squadron because passed basic training'),
        record('2021-12-04T12:00:00Z', 'Application accepted', 'Accepted into UKSF')
    ]
};

export const whitlock = {
    id: 'member-2', membershipState: 2, displayName: 'Cpl.Whitlock.S', firstname: 'Sam', lastname: 'Whitlock', email: 'sam.whitlock@example.com', nation: 'GBR',
    rank: 'Corporal', unitAssignment: 'Air Troop', roleAssignment: 'Section 2iC', steamname: '76561198000000001', teamspeakIdentities: [9],
    settings: { notificationsEmail: true, notificationsTeamspeak: false, sr1Enabled: false }, application: { state: 0 },
    serviceRecord: [
        record('2026-06-06T12:00:00Z', 'You have been promoted to Corporal because section command course passed'),
        record('2023-08-19T12:00:00Z', 'You have been transferred to Air Troop, Sabre Squadron because passed basic training'),
        record('2023-03-09T12:00:00Z', 'Application accepted')
    ]
};

export const discharged = { ...whitlock, id: 'member-3', membershipState: 3, rank: '', unitAssignment: '', roleAssignment: '', serviceRecord: [record('2026-06-12T12:00:00Z', 'You have been discharged because inactive for three months'), ...whitlock.serviceRecord] };

export const applicant = { id: 'applicant-1', membershipState: 1, displayName: 'Mercer.T', firstname: 'Tom', lastname: 'Mercer', email: 'tom.mercer@example.com', nation: 'GBR', application: { state: 2 }, serviceRecord: [], settings: { notificationsEmail: true, notificationsTeamspeak: true, sr1Enabled: false } };

export const passkeys = { hasPassword: true, passkeys: [
    { id: 'pk1', credentialId: 'cred-1', name: 'MacBook Pro', created: '2026-09-30T10:00:00Z', lastUsed: '2026-11-04T09:00:00Z' },
    { id: 'pk2', credentialId: 'cred-2', name: 'Bitwarden', created: '2026-06-02T10:00:00Z', lastUsed: '2026-10-26T10:00:00Z' }
] };

const loa = (id: string, name: string, start: string, end: string, reason: string, inChainOfCommand = false) => ({ id, name, start, end, reason, inChainOfCommand, state: 1 });
export const futureLoas = [loa('l1', 'SqnLdr.Hartley.J', '2026-12-02T00:00:00Z', '2026-12-09T00:00:00Z', 'Holiday'), loa('l2', 'Cpl.Whitlock.S', '2026-12-20T00:00:00Z', '2026-12-28T00:00:00Z', 'Family visit'), loa('l3', 'Pte.Wren.B', '2026-12-20T00:00:00Z', '2026-12-28T00:00:00Z', 'Exams')];

export const ranks = [{ name: 'Corporal', abbreviation: 'Cpl' }, { name: 'Squadron Leader', abbreviation: 'SqnLdr' }];
export const teamspeakClients = [{ clientDbId: 7, clientName: 'SqnLdr.Hartley.J', connected: true }, { clientDbId: 12, clientName: 'Hartley laptop', connected: false }];
export const dischargeCollections = [{ accountId: 'member-3', reinstated: false, discharges: [{ reason: 'Inactive for three months', timestamp: '2026-06-12T12:00:00Z' }] }];

export type Call = { method: string; path: string; search: string; body: unknown };
type Fixture = Record<string, unknown>;
export type ProfileMock = { self?: Fixture; others?: Record<string, Fixture>; passkeys?: Fixture; currentLoas?: Fixture[]; futureLoas?: Fixture[]; extra?: RequestHandler[] };

export async function mockProfile(page: Page, options: Partial<MockOptions> & ProfileMock = {}) {
    const calls: Call[] = [];
    const track = async (request: Request) => {
        const url = new URL(request.url);
        const text = request.method === 'GET' ? '' : await request.clone().text();
        calls.push({ method: request.method, path: url.pathname, search: url.search, body: text ? JSON.parse(text) : undefined });
    };
    let self: Fixture = options.self ?? hartley;
    const others: Record<string, Fixture> = options.others ?? { 'member-2': whitlock, 'member-3': discharged, 'applicant-1': applicant };
    const handlers: RequestHandler[] = [
        ...(options.extra ?? []),
        http.all(`${apiUrl}/*`, async ({ request }) => { await track(request); return undefined; }),
        http.get(`${apiUrl}/accounts`, () => HttpResponse.json(self)),
        http.get(`${apiUrl}/accounts/training`, () => HttpResponse.json([])),
        http.get(`${apiUrl}/accounts/:id`, ({ params }) => others[String(params.id)] ? HttpResponse.json(others[String(params.id)]) : HttpResponse.json({ error: 'Account not found', statusCode: 404 }, { status: 404 })),
        http.put(`${apiUrl}/accounts/name`, async ({ request }) => { const body = await request.json(); self = { ...self, ...(body && typeof body === 'object' ? { firstname: Reflect.get(body, 'firstName'), lastname: Reflect.get(body, 'lastName') } : {}) }; return new HttpResponse(null, { status: 200 }); }),
        http.put(`${apiUrl}/accounts/password`, () => new HttpResponse(null, { status: 200 })),
        http.put(`${apiUrl}/accounts/:id/updatesetting`, async ({ request }) => HttpResponse.json(await request.json())),
        http.get(`${apiUrl}/trainings`, () => HttpResponse.json([])),
        http.get(`${apiUrl}/training-categories`, () => HttpResponse.json([])),
        http.get(`${apiUrl}/accounts/:id/qualifications`, () => HttpResponse.json({ medic: false, engineer: false })),
        http.get(`${apiUrl}/accounts/:id/deployments`, () => HttpResponse.json({ operations: 0, fieldHours: null, lastDeployed: null, mostPlayedMap: null, attendance: [], inField: { accuracyPercent: null, onFootMetres: 0, flownMetres: null, timesWounded: 0, timesUnconscious: 0, explosivesPlaced: 0 } })),
        http.get(`${apiUrl}/ranks`, () => HttpResponse.json(ranks)),
        http.get(`${apiUrl}/passkeys`, () => HttpResponse.json(options.passkeys ?? passkeys)),
        http.delete(`${apiUrl}/passkeys/:id`, () => new HttpResponse(null, { status: 200 })),
        http.get(`${apiUrl}/loa`, ({ request }) => {
            const params = new URL(request.url).searchParams;
            const all = params.get('selectionMode') === 'Current' ? options.currentLoas ?? [] : options.futureLoas ?? futureLoas;
            const data = params.get('viewMode') === 'Mine' ? all.filter(item => item.name === self.displayName) : all;
            return HttpResponse.json({ totalCount: data.length, data });
        }),
        http.get(`${apiUrl}/teamspeak/online`, () => HttpResponse.json(teamspeakClients)),
        http.get(`${apiUrl}/teamspeak/:id`, () => new HttpResponse(null, { status: 200 })),
        http.post(`${apiUrl}/accounts/:id/teamspeak/:teamspeakId`, () => new HttpResponse(null, { status: 200 })),
        http.get(`${apiUrl}/discharges`, () => HttpResponse.json(dischargeCollections)),
        http.post(`${apiUrl}/steamcode/:id`, () => new HttpResponse(null, { status: 200 })),
        http.post(`${apiUrl}/discordcode/:id`, () => new HttpResponse(null, { status: 200 }))
    ];
    const mocked = await mockApi(page, { role: 'member', ...options, extra: handlers });
    return { ...mocked, calls };
}

export const called = (calls: Call[], method: string, path: string) => calls.filter(call => call.method === method && call.path === path);
