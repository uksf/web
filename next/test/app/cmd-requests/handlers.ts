import type { Page } from '@playwright/test';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { apiUrl, mockApi, type MockOptions } from '../mock-api';
import { heldTraining, history, historyTotal, memberUnits, members, myRequests, otherRequests, ranks, roles, roster, trainings, units } from './fixtures';

export type Sent = { method: string; path: string; body: unknown };

export type RequestsMock = { mine?: unknown[]; other?: unknown[]; history?: unknown[]; total?: number; failRequests?: boolean; failWith?: { status: number; error: string }; delay?: boolean };

export function requestHandlers(sent: Sent[], mock: RequestsMock = {}): RequestHandler[] {
    let mine = mock.mine ?? myRequests;
    const record = async (request: Request) => {
        const url = new URL(request.url);
        const text = await request.text();
        sent.push({ method: request.method, path: url.pathname + url.search, body: text ? JSON.parse(text) : undefined });
        return mock.failWith ? HttpResponse.json({ error: mock.failWith.error, statusCode: mock.failWith.status }, { status: mock.failWith.status }) : new HttpResponse(null, { status: 200 });
    };
    return [
        http.get(`${apiUrl}/commandrequests`, async () => {
            if (mock.delay) await new Promise(resolve => setTimeout(resolve, 60_000));
            return mock.failRequests ? HttpResponse.json({ error: 'boom', statusCode: 500 }, { status: 500 }) : HttpResponse.json({ myRequests: mine, otherRequests: mock.other ?? otherRequests });
        }),
        http.get(`${apiUrl}/commandrequests/history`, ({ request }) => {
            const url = new URL(request.url);
            sent.push({ method: 'GET', path: url.pathname + url.search, body: undefined });
            if (/\p{Cc}/u.test(url.searchParams.get('query') ?? '')) return HttpResponse.json({ error: 'query must not contain control characters', statusCode: 400 }, { status: 400 });
            const size = Number(url.searchParams.get('pageSize'));
            const rows = (mock.history ?? history).slice(0, size);
            return HttpResponse.json({ data: rows, totalCount: mock.total ?? (mock.history ? mock.history.length : historyTotal) });
        }),
        http.patch(`${apiUrl}/commandrequests/:id`, async ({ request, params }) => {
            const response = await record(request);
            if (!mock.failWith) mine = (mine as { data: { id: string } }[]).filter(item => item.data.id !== params.id);
            return response;
        }),
        http.post(`${apiUrl}/commandrequests/create/:kind`, ({ request }) => record(request)),
        http.patch(`${apiUrl}/accounts/training`, ({ request }) => record(request)),
        http.get(`${apiUrl}/accounts/members`, () => HttpResponse.json(members)),
        http.get(`${apiUrl}/accounts/roster`, () => HttpResponse.json(roster)),
        http.get(`${apiUrl}/accounts/:id`, ({ params }) => params.id === 'training' ? undefined : HttpResponse.json({ id: params.id, attachedTroop: params.id === 'holloway' ? 'boat' : null })),
        http.get(`${apiUrl}/ranks`, () => HttpResponse.json(ranks)),
        http.get(`${apiUrl}/roles`, () => HttpResponse.json(roles)),
        http.get(`${apiUrl}/trainings`, () => HttpResponse.json(trainings)),
        http.get(`${apiUrl}/units`, ({ request }) => {
            const params = new URL(request.url).searchParams;
            const filter = params.get('filter');
            if (!params.get('accountId')) return HttpResponse.json(units);
            return HttpResponse.json(filter === 'auxiliary' ? memberUnits.slice(1) : filter === 'secondary' ? [] : memberUnits);
        }),
        http.get(`${apiUrl}/accounts/training`, ({ request }) => HttpResponse.json(new URL(request.url).searchParams.getAll('ids').map(id => ({ id, trainings: heldTraining[id] ?? [] }))))
    ];
}

export async function openRequests(page: Page, mock: RequestsMock = {}, options: Partial<MockOptions> = {}, path = '/command/requests') {
    const sent: Sent[] = [];
    const api = await mockApi(page, { role: 'admin', ...options, extra: [...(options.extra ?? []), ...requestHandlers(sent, mock)] });
    await page.goto(path);
    await page.locator('#main').waitFor();
    return { sent, ...api };
}
