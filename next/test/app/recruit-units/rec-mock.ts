import { http, HttpResponse, type RequestHandler } from 'msw';
import { accounts, apiUrl, type MockOptions } from '../mock-api';
import { activeApplications, comments, completedApplications, details, funnel, meSettings, recruiters, stats } from './rec-fixtures';

export type Sent = { method: string; path: string; body: unknown };

const roleClaim = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';
export const recruiterClaims = { [roleClaim]: ['RECRUITER'] };
export const leadClaims = { [roleClaim]: ['RECRUITER', 'RECRUITER_LEAD'] };

export type RecOptions = { active?: unknown[]; failActive?: boolean; lead?: boolean; settings?: Record<string, unknown>; withoutSr1?: boolean; failAvailability?: boolean };

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export function recruitmentApi(options: RecOptions = {}) {
    const sent: Sent[] = [];
    const applications = clone(details);
    const activity = clone(stats.activity);
    const threads = clone(comments);
    const record = async (request: Request) => {
        const url = new URL(request.url);
        const text = request.method === 'GET' ? '' : await request.text();
        sent.push({ method: request.method, path: url.pathname + url.search, body: text ? JSON.parse(text) : undefined });
    };
    const handlers: RequestHandler[] = [
        http.get(`${apiUrl}/accounts`, () => HttpResponse.json({ ...accounts.member, settings: options.settings ?? meSettings })),
        http.get(`${apiUrl}/recruitment/applications/active`, () => options.failActive ? HttpResponse.json({ error: 'Down', statusCode: 500 }, { status: 500 }) : HttpResponse.json(options.active ?? activeApplications)),
        http.get(`${apiUrl}/recruitment/applications/completed`, async ({ request }) => {
            await record(request);
            const params = new URL(request.url).searchParams;
            const query = (params.get('query') ?? '').toLowerCase();
            const recruiter = params.get('recruiterId') ?? '';
            const page = Number(params.get('page') ?? 1);
            const size = Number(params.get('pageSize') ?? 15);
            const matched = completedApplications.filter(item => (!query || item.displayName.toLowerCase().includes(query)) && (!recruiter || item.recruiter === recruiters.find(entry => entry.id === recruiter)?.name));
            const many = Array.from({ length: 21 }, () => matched).flat();
            return HttpResponse.json({ data: many.slice((page - 1) * size, page * size).map((item, index) => ({ ...item, account: { ...item.account, id: index < matched.length ? item.account.id : `${item.account.id}-${page}-${index}` } })), totalCount: many.length + 4 });
        }),
        http.get(`${apiUrl}/recruitment/recruiters`, () => HttpResponse.json(recruiters)),
        http.get(`${apiUrl}/recruitment/stats`, () => HttpResponse.json({ ...stats, activity: options.withoutSr1 ? activity.filter(item => item.account.id !== 'member-1') : activity })),
        http.get(`${apiUrl}/application/analytics/funnel`, () => HttpResponse.json(funnel)),
        http.get(`${apiUrl}/recruitment/applications/:id`, ({ params }) => {
            const found = applications[String(params.id)];
            return found ? HttpResponse.json(found) : HttpResponse.json({ error: 'Not found', statusCode: 404 }, { status: 404 });
        }),
        http.post(`${apiUrl}/recruitment/applications/:id/recruiter`, async ({ request, params }) => {
            await record(request);
            const target = applications[String(params.id)];
            const chosen = recruiters.find(item => item.id === (sent.at(-1)?.body as { newRecruiter: string }).newRecruiter);
            if (target && chosen) Object.assign(target, { recruiterId: chosen.id, recruiter: chosen.name });
            return new HttpResponse(null, { status: 200 });
        }),
        http.post(`${apiUrl}/recruitment/applications/:id`, async ({ request, params }) => {
            await record(request);
            const target = applications[String(params.id)];
            const state = (sent.at(-1)?.body as { updatedState: number }).updatedState;
            if (target?.age.years !== undefined && target.age.years < target.acceptableAge && state === 0) return HttpResponse.json({ error: 'Applicant is too young', statusCode: 400 }, { status: 400 });
            if (target) target.account.application.state = state;
            return new HttpResponse(null, { status: 200 });
        }),
        http.get(`${apiUrl}/teamspeak/:id/onlineUserDetails`, ({ params }) => HttpResponse.json(params.id === 'tom' || params.id === 'doyle' ? { online: true, nickname: `Rct.${params.id === 'tom' ? 'Mercer.T' : 'Doyle.L'}` } : { online: false, nickname: '' })),
        http.get(`${apiUrl}/discord/:id/onlineUserDetails`, () => HttpResponse.json({ online: false, nickname: 'x' })),
        http.get(`${apiUrl}/commentthread/canpost/:id`, () => HttpResponse.json(true)),
        http.get(`${apiUrl}/commentthread/:id`, ({ params }) => HttpResponse.json({ comments: threads[String(params.id)] ?? [] })),
        http.put(`${apiUrl}/commentthread/:id`, async ({ request, params }) => {
            await record(request);
            const list = threads[String(params.id)] ??= [];
            list.unshift({ id: `new-${list.length}`, author: 'member-1', content: (sent.at(-1)?.body as { content: string }).content, displayName: 'SqnLdr.Hartley.J', timestamp: '2026-12-09T11:00:00Z' });
            return new HttpResponse(null, { status: 200 });
        }),
        http.post(`${apiUrl}/commentthread/:id/:commentId`, async ({ request, params }) => {
            await record(request);
            threads[String(params.id)] = (threads[String(params.id)] ?? []).filter(item => item.id !== params.commentId);
            return new HttpResponse(null, { status: 200 });
        }),
        http.put(`${apiUrl}/recruitment/recruiters/:id/sr1-enabled`, async ({ request }) => {
            await record(request);
            return options.failAvailability ? HttpResponse.json({ error: 'Unavailable' }, { status: 500 }) : HttpResponse.json(sent.at(-1)?.body);
        })
    ];
    return { handlers, sent, applications, activity };
}

export function recruiterOptions(options: RecOptions = {}): { mock: MockOptions; api: ReturnType<typeof recruitmentApi> } {
    const api = recruitmentApi(options);
    return { api, mock: { role: 'member', claims: options.lead ? leadClaims : recruiterClaims, extra: api.handlers } };
}
