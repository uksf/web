import type { Page } from '@playwright/test';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { memberName, type Member, type Rank, type Role, type Training, type TrainingCategory, type Unit, type UnitTree } from '../../../src/app/pages/command-org/types';
import { apiUrl, mockApi, type MockOptions } from '../mock-api';
import * as fixtures from './fixtures';

export type Call = { method: string; path: string; search: string; body: unknown };

export type CommandState = { ranks: Rank[]; roles: Role[]; trainings: Training[]; categories: TrainingCategory[]; census: Member[]; tree: UnitTree; units: Unit[]; unit: Unit; failing: string[] };

export function initialState(): CommandState {
    return { ranks: structuredClone(fixtures.ranks), roles: structuredClone(fixtures.roles), trainings: structuredClone(fixtures.trainings), categories: structuredClone(fixtures.trainingCategories), census: structuredClone(fixtures.census), tree: structuredClone(fixtures.unitTree), units: structuredClone(fixtures.allUnits), unit: structuredClone(fixtures.airTroop), failing: [] };
}

const json = (value: unknown) => HttpResponse.json(value as Record<string, unknown>);

function memberPage(state: CommandState, url: URL) {
    const page = Number(url.searchParams.get('page') ?? 1);
    const size = Number(url.searchParams.get('pageSize') ?? 15);
    const query = (url.searchParams.get('query') ?? '').toLowerCase();
    const view = url.searchParams.get('viewMode')?.toLowerCase();
    let list = [...state.census].sort((a, b) => a.lastname.localeCompare(b.lastname));
    if (view === 'coc') list = list.filter(member => ['m-holloway', 'm-abernethy', 'm-fairbairn', 'm-kowalski'].includes(member.id));
    if (view === 'unit') list = list.filter(member => member.unitObject?.id === 'u-boat');
    const text = (member: Member) => [member.firstname, member.lastname, member.rankObject?.name, member.roleObject?.name, ...(member.unitObjects ?? []).map(unit => unit.name)].join(' ').toLowerCase();
    if (query) list = list.filter(member => query.split('||').some(group => group.split('&&').every(term => text(member).includes(term.trim()))));
    return { totalCount: list.length, data: list.slice((page - 1) * size, page * size) };
}

export function commandHandlers(state: CommandState, calls: Call[]): RequestHandler[] {
    const record = async (request: Request) => {
        const url = new URL(request.url);
        const text = request.method === 'GET' ? '' : await request.clone().text();
        let body: unknown = text;
        try { body = text ? JSON.parse(text) : undefined; } catch { body = text; }
        calls.push({ method: request.method, path: url.pathname, search: url.search, body });
        return state.failing.includes(`${request.method} ${url.pathname}`);
    };
    const fail = () => HttpResponse.json({ error: 'The API refused the change', statusCode: 400, detailCode: 0, validation: null }, { status: 400 });
    return [
        http.all(`${apiUrl}/*`, async ({ request }) => {
            const url = new URL(request.url);
            if (!/^\/(ranks|roles|trainings|training-categories|units|command\/members|accounts\/[^/]+\/(qualifications|training))/.test(url.pathname)) return undefined;
            if (await record(request)) return fail();
            return undefined;
        }),
        http.get(`${apiUrl}/command/members`, ({ request }) => json(memberPage(state, new URL(request.url)))),
        http.put(`${apiUrl}/accounts/:id/qualifications`, async ({ params, request }) => {
            const member = state.census.find(item => item.id === params.id);
            if (member) member.qualifications = await request.json() as Member['qualifications'];
            return new HttpResponse(null, { status: 200 });
        }),
        http.get(`${apiUrl}/ranks`, () => json(state.ranks)),
        http.post(`${apiUrl}/ranks/order`, async ({ request }) => { state.ranks = (await request.json() as Rank[]).map((rank, order) => ({ ...rank, order })); return json(state.ranks); }),
        http.post(`${apiUrl}/ranks/:check`, async ({ params, request }) => {
            const body = await request.json().catch(() => ({})) as Partial<Rank>;
            return json(state.ranks.find(rank => rank.id !== body.id && (rank.name === params.check || rank.teamspeakGroup === params.check)) ?? null);
        }),
        http.post(`${apiUrl}/ranks`, async ({ request }) => { state.ranks = [...state.ranks, { ...(await request.json() as Rank), id: `rank-new-${state.ranks.length}`, order: state.ranks.length }]; return new HttpResponse(null, { status: 200 }); }),
        http.patch(`${apiUrl}/ranks`, async ({ request }) => { const body = await request.json() as Rank; state.ranks = state.ranks.map(rank => rank.id === body.id ? body : rank); return json(state.ranks); }),
        http.delete(`${apiUrl}/ranks/:id`, ({ params }) => { state.ranks = state.ranks.filter(rank => rank.id !== params.id); return json(state.ranks); }),
        http.get(`${apiUrl}/roles`, () => json({ roles: state.roles })),
        http.post(`${apiUrl}/roles/:check`, async ({ params, request }) => {
            const body = await request.json().catch(() => ({})) as Partial<Role>;
            return json(state.roles.find(role => role.id !== body.id && role.name === params.check) ?? null);
        }),
        http.put(`${apiUrl}/roles`, async ({ request }) => { state.roles = [...state.roles, { ...(await request.json() as Role), id: `role-new-${state.roles.length}` }]; return json({ roles: state.roles }); }),
        http.patch(`${apiUrl}/roles`, async ({ request }) => { const body = await request.json() as Role; state.roles = state.roles.map(role => role.id === body.id ? body : role); return json({ roles: state.roles }); }),
        http.delete(`${apiUrl}/roles/:id`, ({ params }) => { state.roles = state.roles.filter(role => role.id !== params.id); return json({ roles: state.roles }); }),
        http.get(`${apiUrl}/trainings/check-unique`, ({ request }) => {
            const url = new URL(request.url);
            const check = url.searchParams.get('check');
            const ignore = url.searchParams.get('ignoreId');
            return json(!state.trainings.some(item => item.id !== ignore && (item.name === check || item.shortName === check || item.teamspeakGroup === check)));
        }),
        http.get(`${apiUrl}/trainings`, () => json(state.trainings)),
        http.post(`${apiUrl}/trainings`, async ({ request }) => { state.trainings = [...state.trainings, { ...(await request.json() as Training), id: `training-new-${state.trainings.length}` }]; return new HttpResponse(null, { status: 200 }); }),
        http.patch(`${apiUrl}/trainings`, async ({ request }) => { const body = await request.json() as Training; state.trainings = state.trainings.map(item => item.id === body.id ? body : item); return json(state.trainings); }),
        http.delete(`${apiUrl}/trainings/:id`, ({ params }) => { state.trainings = state.trainings.filter(item => item.id !== params.id); return json(state.trainings); }),
        http.put(`${apiUrl}/trainings/:id/category`, async ({ params, request }) => { const { categoryId } = await request.json() as { categoryId: string | null }; state.trainings = state.trainings.map(item => item.id === params.id ? { ...item, categoryId } : item); return json(state.trainings); }),
        http.get(`${apiUrl}/training-categories`, () => json(state.categories)),
        http.post(`${apiUrl}/training-categories`, async ({ request }) => { state.categories = [...state.categories, { id: `category-new-${state.categories.length}`, name: (await request.json() as TrainingCategory).name }]; return json(state.categories); }),
        http.patch(`${apiUrl}/training-categories/:id`, async ({ params, request }) => { const { name } = await request.json() as TrainingCategory; state.categories = state.categories.map(item => item.id === params.id ? { ...item, name } : item); return json(state.categories); }),
        http.delete(`${apiUrl}/training-categories/:id`, ({ params }) => { state.categories = state.categories.filter(item => item.id !== params.id); state.trainings = state.trainings.map(item => item.categoryId === params.id ? { ...item, categoryId: null } : item); return json(state.categories); }),
        http.get(`${apiUrl}/units/tree`, () => json(state.tree)),
        http.get(`${apiUrl}/units/exists/:check`, ({ params, request }) => {
            const ignore = new URL(request.url).searchParams.get('id');
            const check = String(params.check).toLowerCase();
            return json(state.units.some(unit => unit.id !== ignore && [unit.name, unit.shortname, unit.callsign, unit.teamspeakGroup, unit.discordRoleId].some(value => value && value.toLowerCase() === check)));
        }),
        http.get(`${apiUrl}/units/:id`, ({ params }) => json(params.id === state.unit.id ? state.unit : { ...state.units.find(unit => unit.id === params.id), unitMembers: [] })),
        http.get(`${apiUrl}/units`, () => json(state.units)),
        http.post(`${apiUrl}/units`, () => new HttpResponse(null, { status: 200 })),
        http.put(`${apiUrl}/units/:id`, () => new HttpResponse(null, { status: 200 })),
        http.delete(`${apiUrl}/units/:id`, () => new HttpResponse(null, { status: 200 })),
        http.patch(`${apiUrl}/units/:id/parent`, () => new HttpResponse(null, { status: 200 })),
        http.patch(`${apiUrl}/units/:id/order`, () => new HttpResponse(null, { status: 200 }))
    ];
}

export function requestAccounts(state: CommandState, others: { id: string; displayName: string }[] = []): RequestHandler[] {
    const accounts = state.census.map(member => ({ id: member.id, displayName: memberName(member) }));
    return [
        http.get(`${apiUrl}/accounts/members`, () => json([...accounts, ...others.filter(other => !accounts.some(account => account.displayName === other.displayName))])),
        http.get(`${apiUrl}/accounts/roster`, () => json(state.census.map(member => ({ id: member.id, rank: member.rankObject?.name ?? '', roleAssignment: member.roleObject?.name ?? '' })))),
        http.get(`${apiUrl}/accounts/m-:key`, ({ params }) => json({ id: `m-${params.key}`, attachedTroop: state.census.find(member => member.id === `m-${params.key}`)?.attachedTroop ?? null })),
        http.get(`${apiUrl}/accounts/training`, ({ request }) => json(new URL(request.url).searchParams.getAll('ids').map(id => ({ id, trainings: state.census.find(member => member.id === id)?.trainings.map(training => training.id) ?? [] }))))
    ];
}

export async function mockCommand(page: Page, options: Partial<MockOptions> & { state?: CommandState } = {}) {
    const state = options.state ?? initialState();
    const calls: Call[] = [];
    const mock = await mockApi(page, { role: 'admin', ...options, extra: [...commandHandlers(state, calls), ...(options.extra ?? [])] });
    const isCheck = (call: Call) => call.method === 'POST' && /^\/(ranks\/(?!order$)|roles\/)[^/]+$/.test(call.path);
    const writes = () => calls.filter(call => call.method !== 'GET' && !isCheck(call)).map(({ method, path, body }) => ({ method, path, body }));
    return { ...mock, state, calls, writes };
}
