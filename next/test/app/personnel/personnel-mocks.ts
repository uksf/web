import { http, HttpResponse, type RequestHandler } from 'msw';
import { apiUrl } from '../mock-api';
import { currentLoas, discharges, futureLoas, pastLoas, pastTotal, roster, type MockLoa } from './fixtures';

export type Recorded = { method: string; path: string; query: Record<string, string>; body: unknown };
export type PersonnelData = { current?: MockLoa[]; future?: MockLoa[]; past?: MockLoa[]; pastTotal?: number; roster?: unknown[] | 'fail'; discharges?: typeof discharges | 'fail'; loas?: 'fail'; createLoa?: { status: number; error: string }; delay?: number; reinstateDelay?: Record<string, number>; reinstateFail?: string };

const covers = (loa: MockLoa, day: string) => loa.start.slice(0, 10) <= day && loa.end.slice(0, 10) >= day;
const failure = (error: string) => HttpResponse.json({ error, statusCode: 500, detailCode: 0, validation: { reports: [] } }, { status: 500 });

export function personnelMocks(data: PersonnelData = {}) {
    const recorded: Recorded[] = [];
    const store = { current: [...(data.current ?? currentLoas)], future: [...(data.future ?? futureLoas)], past: [...(data.past ?? pastLoas)] };
    let people = data.discharges === 'fail' ? [] : structuredClone(data.discharges ?? discharges);
    const record = async (request: Request) => {
        const url = new URL(request.url);
        const text = request.method === 'GET' ? '' : await request.text();
        recorded.push({ method: request.method, path: url.pathname, query: Object.fromEntries(url.searchParams), body: text ? JSON.parse(text) : undefined });
        if (data.delay) await new Promise(resolve => setTimeout(resolve, data.delay));
    };
    const handlers: RequestHandler[] = [
        http.get(`${apiUrl}/loa`, async ({ request }) => {
            await record(request);
            if (data.loas === 'fail') return failure('LOA query failed');
            const params = new URL(request.url).searchParams;
            const mode = params.get('selectionMode');
            const list = mode === 'past' ? store.past : mode === 'future' ? store.future : store.current;
            const query = (params.get('query') ?? '').toLowerCase();
            const day = params.get('dateMode') === 'select' ? params.get('selectedDate')?.slice(0, 10) : undefined;
            const rows = list.filter(loa => loa.name.toLowerCase().includes(query) && (!day || covers(loa, day)));
            const page = Number(params.get('page')), size = Number(params.get('pageSize'));
            const total = mode === 'past' && !query && !day ? data.pastTotal ?? pastTotal : rows.length;
            return HttpResponse.json({ totalCount: total, data: rows.slice((page - 1) * size, page * size) });
        }),
        http.delete(`${apiUrl}/loa/:id`, async ({ request, params }) => {
            await record(request);
            store.current = store.current.filter(loa => loa.id !== params.id);
            store.future = store.future.filter(loa => loa.id !== params.id);
            return new HttpResponse(null, { status: 200 });
        }),
        http.post(`${apiUrl}/commandrequests/create/loa`, async ({ request }) => {
            await record(request);
            if (data.createLoa) return HttpResponse.json({ error: data.createLoa.error, statusCode: data.createLoa.status, detailCode: 0, validation: { reports: [] } }, { status: data.createLoa.status });
            return new HttpResponse(null, { status: 200 });
        }),
        http.get(`${apiUrl}/accounts/roster`, async ({ request }) => {
            await record(request);
            return data.roster === 'fail' ? failure('Roster failed') : HttpResponse.json(data.roster ?? roster);
        }),
        http.get(`${apiUrl}/discharges`, async ({ request }) => {
            await record(request);
            return data.discharges === 'fail' ? failure('Discharges failed') : HttpResponse.json(people);
        }),
        http.post(`${apiUrl}/discharges/reinstate/:id`, async ({ request, params }) => {
            await record(request);
            const id = String(params.id);
            if (data.reinstateDelay?.[id]) await new Promise(resolve => setTimeout(resolve, data.reinstateDelay![id]));
            if (data.reinstateFail === id) return failure(`Reinstatement refused for ${id}`);
            people = people.map(item => item.id === params.id ? { ...item, reinstated: true } : item);
            return HttpResponse.json(people);
        }),
        http.post(`${apiUrl}/commandrequests/create/reinstate`, async ({ request }) => {
            await record(request);
            return new HttpResponse(null, { status: 200 });
        }),
        http.post(`${apiUrl}/commandrequests/exists`, async ({ request }) => {
            await record(request);
            return HttpResponse.json(true);
        })
    ];
    return { handlers, recorded };
}
