import type { Page } from '@playwright/test';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { apiUrl, mockApi, token } from '../mock-api';

export type Account = Record<string, unknown> & { id: string; membershipState: number };

const base: Account = {
    id: 'applicant-1', membershipState: 1, email: 'tom.mercer@example.com', firstname: 'Tom', lastname: 'Mercer', displayName: 'Mercer.T',
    dob: '1998-03-14T00:00:00Z', nation: 'GBR', teamspeakIdentities: [], steamname: null, discordId: null, application: null,
    armaExperience: null, unitsExperience: null, background: null, militaryExperience: false, rolePreferences: [], reference: null
};

const connectedAccount = { teamspeakIdentities: [5], steamname: '76561198000000001', discordId: '311111111111111111' };
const details = { armaExperience: 'Around 2,000 hours, mostly co-op and some public milsim servers.', unitsExperience: 'No', background: 'Software tester from Leeds. I play most evenings and I like slow, planned operations.', militaryExperience: false, rolePreferences: ['NCO', 'Medic'], reference: 'Reddit' };
const application = (state: number) => ({ state, applicationCommentThread: 'thread-1', recruiter: 'recruiter-1', dateCreated: '2026-11-24T10:00:00Z', dateAccepted: '2026-11-27T10:00:00Z' });

export const stages = {
    unconfirmed: { membershipState: 0 },
    teamspeak: {},
    steam: { teamspeakIdentities: [5] },
    discord: { teamspeakIdentities: [5], steamname: '76561198000000001' },
    details: connectedAccount,
    submitted: { ...connectedAccount, ...details, application: application(2) },
    rejected: { ...connectedAccount, ...details, application: application(1) },
    accepted: { ...connectedAccount, ...details, membershipState: 2, displayName: 'Rct.Mercer.T', application: application(0) }
} satisfies Record<string, Partial<Account>>;

export type Stage = keyof typeof stages;

export const account = (stage: Stage): Account => ({ ...base, ...stages[stage] });

export const teamspeakClients = [{ clientDbId: 5, clientName: 'Tom Mercer', connected: false }, { clientDbId: 9, clientName: 'Barry Miller', connected: true }];

const comment = (index: number, own: boolean, text: string, hoursAgo: number) => ({ id: `c${index}`, author: own ? 'applicant-1' : 'recruiter-1', displayName: own ? 'Rct.Mercer.T' : 'Sgt.Thackeray.B', content: text, timestamp: new Date(Date.parse('2026-11-04T12:00:00Z') - hoursAgo * 3_600_000).toISOString() });

export const comments = [
    comment(8, false, 'Great. Join TeamSpeak at 19:00 and wait in the Candidates lobby.', 1),
    comment(7, true, 'Yes, I can make Saturday. Modpack is installed.', 48),
    comment(6, false, 'Are you free for a candidate op this Saturday at 19:30 UK time?', 49),
    comment(5, false, 'Yes. You talk on TeamSpeak and on the in-game radio.', 96),
    comment(4, true, 'Installed. The guide was clear.', 120),
    comment(3, false, 'Read the modpack guide and install it before Saturday.', 121),
    comment(2, true, 'Thanks. What should I do first?', 144),
    comment(1, false, 'Welcome. I will be your recruitment officer.', 145)
];

export type Call = { method: string; path: string; body: unknown };

export function recordCalls(page: Page): Call[] {
    const calls: Call[] = [];
    page.on('request', request => {
        if (!request.url().startsWith(apiUrl) || request.method() === 'OPTIONS') return;
        const url = new URL(request.url());
        const text = request.postData();
        let body: unknown = text ?? undefined;
        try { body = text ? JSON.parse(text) : undefined; } catch { body = text; }
        calls.push({ method: request.method(), path: url.pathname + url.search, body });
    });
    return calls;
}

export type State = { account: Account | null; signedIn: boolean; comments: typeof comments };

export function applicationHandlers(state: State, extra: RequestHandler[] = []): RequestHandler[] {
    return [
        ...extra,
        http.get(`${apiUrl}/auth/refresh`, () => state.signedIn ? HttpResponse.json({ token: token(state.account?.membershipState === 2 ? 'member' : 'applicant') }) : new HttpResponse(null, { status: 401 })),
        http.get(`${apiUrl}/accounts`, () => state.signedIn && state.account ? HttpResponse.json(state.account) : new HttpResponse(null, { status: 401 })),
        http.get(`${apiUrl}/accounts/nations`, () => HttpResponse.json(['GBR', 'USA'])),
        http.get(`${apiUrl}/accounts/exists`, ({ request }) => HttpResponse.json(new URL(request.url).searchParams.get('check') === 'taken@example.com')),
        http.get(`${apiUrl}/accounts/recruiter-1`, () => HttpResponse.json({ id: 'recruiter-1', displayName: 'Sgt.Thackeray.B' })),
        http.post(`${apiUrl}/application/analytics/event`, () => new HttpResponse(null, { status: 200 })),
        http.get(`${apiUrl}/teamspeak/online`, () => HttpResponse.json(teamspeakClients)),
        http.get(`${apiUrl}/commentthread/canpost/:id`, () => HttpResponse.json(state.account?.membershipState !== 2)),
        http.get(`${apiUrl}/commentthread/:id`, () => HttpResponse.json({ comments: state.comments })),
        http.put(`${apiUrl}/commentthread/:id`, async ({ request }) => {
            const body = await request.json() as { content: string };
            state.comments = [{ id: `c${state.comments.length + 1}`, author: 'applicant-1', displayName: 'Rct.Mercer.T', content: body.content, timestamp: new Date().toISOString() }, ...state.comments];
            return new HttpResponse(null, { status: 200 });
        })
    ];
}

export function stage(stageName: Stage | null): State {
    return { account: stageName ? account(stageName) : null, signedIn: !!stageName, comments: [...comments] };
}

export const ok = () => new HttpResponse(null, { status: 200 });
export const apiError = (error: string, status = 400) => HttpResponse.json({ error, statusCode: status, detailCode: 0, validation: { reports: [] } }, { status });

export async function openApplication(page: Page, stageName: Stage | null, extra: RequestHandler[] = [], path = '/application') {
    const state = stage(stageName);
    const calls = recordCalls(page);
    const role = stageName === null ? 'guest' : stageName === 'accepted' ? 'member' : 'applicant';
    const { hubs } = await mockApi(page, { role, extra: applicationHandlers(state, extra) });
    await page.goto(path);
    return { state, calls, hubs };
}

export const called = (calls: Call[], method: string, path: string) => calls.filter(call => call.method === method && call.path === path);
