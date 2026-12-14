import type { Page } from '@playwright/test';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { apiUrl, mockApi, type Role } from '../mock-api';
import { boardList, members, ranks, unitTasks, units } from './board-fixtures';
import { docsState, docsHandlers } from './docs-mock';

export type Sent = { method: string; path: string; body: unknown };

export type InfoState = {
    boards: typeof boardList;
    board: ReturnType<typeof unitTasks>;
    boardStatus: number;
    moveFails: boolean;
    moreDone: ReturnType<typeof unitTasks>['columns'][number]['cards'];
    comments: Record<string, { id: string; author: string; content: string; displayName: string; timestamp: string }[]>;
    docs: ReturnType<typeof docsState>;
};

export function infoState(): InfoState {
    return {
        boards: boardList.map(board => ({ ...board })),
        board: unitTasks(),
        boardStatus: 200,
        moveFails: false,
        moreDone: [],
        comments: { 'thread-c4': [{ id: 'k1', author: 'm-okafor', content: 'First session booked for Thursday.', displayName: 'Cpl.Okafor.N', timestamp: '2026-12-12T10:00:00Z' }] },
        docs: docsState()
    };
}

async function bodyOf(request: Request): Promise<unknown> {
    const text = await request.text();
    if (!text) return null;
    try { return JSON.parse(text); } catch { return text; }
}

export function boardHandlers(state: InfoState, sent: Sent[]): RequestHandler[] {
    const record = async (request: Request) => {
        const body = request.method === 'GET' ? null : await bodyOf(request.clone());
        sent.push({ method: request.method, path: new URL(request.url).pathname + new URL(request.url).search, body });
        return body;
    };
    const ok = () => new HttpResponse(null, { status: 200 });
    return [
        http.all(`${apiUrl}/*`, async ({ request }) => { await record(request); return undefined; }),
        http.get(`${apiUrl}/accounts/members`, () => HttpResponse.json(members)),
        http.get(`${apiUrl}/units`, () => HttpResponse.json(units)),
        http.get(`${apiUrl}/ranks`, () => HttpResponse.json(ranks)),
        http.get(`${apiUrl}/boards`, () => HttpResponse.json(state.boards)),
        http.post(`${apiUrl}/boards`, async ({ request }) => {
            const body = await bodyOf(request) as { name: string; color: string };
            const created = { id: `board-new-${state.boards.length}`, name: body.name, color: body.color, memberCount: 0 };
            state.boards.push(created);
            return HttpResponse.json(created);
        }),
        http.get(`${apiUrl}/boards/:id`, ({ params }) => {
            if (state.boardStatus !== 200) return HttpResponse.json({ error: 'Access denied', statusCode: state.boardStatus }, { status: state.boardStatus });
            if (params.id === 'unit-tasks') return HttpResponse.json(state.board);
            const listed = state.boards.find(board => board.id === params.id);
            if (!listed) return HttpResponse.json({ error: 'Board not found', statusCode: 404 }, { status: 404 });
            return HttpResponse.json({ ...unitTasks(), id: listed.id, name: listed.name, color: listed.color, permissions: { units: [], members: [], expandToSubUnits: true } });
        }),
        http.put(`${apiUrl}/boards/:id`, async ({ request, params }) => {
            const body = await bodyOf(request) as { name: string; color: string; permissions: InfoState['board']['permissions'] };
            state.boards = state.boards.map(board => board.id === params.id ? { ...board, name: body.name, color: body.color } : board);
            if (params.id === 'unit-tasks') state.board = { ...state.board, name: body.name, color: body.color, permissions: body.permissions };
            return ok();
        }),
        http.delete(`${apiUrl}/boards/:id`, ({ params }) => { state.boards = state.boards.filter(board => board.id !== params.id); return ok(); }),
        http.post(`${apiUrl}/boards/:id/cards`, async ({ request }) => {
            const body = await bodyOf(request) as { title: string };
            const todo = state.board.columns[0];
            const created = { ...todo.cards[0], id: `c-new-${Date.now()}`, title: body.title, labels: [], assigneeId: null, assigneeName: null, detail: '', commentThreadId: null, activity: [] };
            todo.cards.push(created);
            todo.totalCards++;
            return HttpResponse.json(created);
        }),
        http.put(`${apiUrl}/boards/:id/cards/:card/move`, ({ params }) => state.moveFails ? HttpResponse.json({ error: 'Move failed', statusCode: 400 }, { status: 400 }) : HttpResponse.json({ id: params.card })),
        http.put(`${apiUrl}/boards/:id/cards/:card`, async ({ request, params }) => {
            const body = await bodyOf(request) as { title: string; detail: string; labels: string[]; assigneeId: string | null };
            for (const column of state.board.columns) column.cards = column.cards.map(item => item.id === params.card ? { ...item, ...body, assigneeName: members.find(member => member.id === body.assigneeId)?.displayName ?? null } : item);
            return HttpResponse.json({ id: params.card });
        }),
        http.delete(`${apiUrl}/boards/:id/cards/:card`, ({ params }) => {
            for (const column of state.board.columns) {
                const before = column.cards.length;
                column.cards = column.cards.filter(item => item.id !== params.card);
                column.totalCards -= before - column.cards.length;
            }
            return ok();
        }),
        http.post(`${apiUrl}/boards/:id/cards/:card/commentthread`, ({ params }) => new HttpResponse(`thread-${params.card}`, { status: 200, headers: { 'content-type': 'text/plain' } })),
        http.get(`${apiUrl}/boards/:id/done`, () => HttpResponse.json(state.moreDone)),
        http.get(`${apiUrl}/commentthread/canpost/:thread`, () => HttpResponse.json(true)),
        http.get(`${apiUrl}/commentthread/:thread`, ({ params }) => HttpResponse.json({ comments: state.comments[String(params.thread)] ?? [] })),
        http.put(`${apiUrl}/commentthread/:thread`, async ({ request, params }) => {
            const body = await bodyOf(request) as { content: string };
            const thread = String(params.thread);
            state.comments[thread] = [{ id: `k-${Date.now()}`, author: 'member-1', content: body.content, displayName: 'SqnLdr.Hartley.J', timestamp: new Date().toISOString() }, ...(state.comments[thread] ?? [])];
            return ok();
        }),
        http.post(`${apiUrl}/commentthread/:thread/:comment`, ({ params }) => {
            const thread = String(params.thread);
            state.comments[thread] = (state.comments[thread] ?? []).filter(comment => comment.id !== params.comment);
            return ok();
        }),
    ];
}

export async function mockInfo(page: Page, role: Role, state = infoState(), extra: RequestHandler[] = []) {
    const sent: Sent[] = [];
    const mocked = await mockApi(page, { role, extra: [...extra, ...boardHandlers(state, sent), ...docsHandlers(state.docs)] });
    return { ...mocked, sent, state };
}
