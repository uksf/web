import type { Page } from '@playwright/test';
import { http, HttpResponse, type JsonBodyType, type RequestHandler } from 'msw';
import { apiUrl, mockApi, type MockOptions } from '../mock-api';

export type Sent = { method: string; path: string; query: Record<string, string>; body: unknown };

export class Recorder {
    readonly sent: Sent[] = [];

    async record(request: Request): Promise<void> {
        const url = new URL(request.url);
        const text = request.method === 'GET' ? '' : await request.clone().text();
        let body: unknown;
        try { body = text ? JSON.parse(text) : undefined; } catch { body = text; }
        this.sent.push({ method: request.method, path: url.pathname, query: Object.fromEntries(url.searchParams), body });
    }

    find(method: string, path: string): Sent[] {
        return this.sent.filter(item => item.method === method && item.path === path);
    }

    last(method: string, path: string): Sent | undefined {
        return this.find(method, path).at(-1);
    }
}

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
type Reply = JsonBodyType | ((request: Request, params: Record<string, string>) => JsonBodyType | Response | Promise<JsonBodyType | Response>);

export function route(recorder: Recorder, method: Method, path: string, reply: Reply): RequestHandler {
    return http[method](`${apiUrl}${path}`, async ({ request, params }) => {
        await recorder.record(request);
        const value = typeof reply === 'function' ? await reply(request, params as Record<string, string>) : reply;
        return value instanceof Response ? value : HttpResponse.json(value);
    });
}

export const apiError = (error: string, status = 400) => HttpResponse.json({ error, statusCode: status, detailCode: 0, validation: { reports: [] } }, { status });

export async function adminApi(page: Page, extra: (recorder: Recorder) => RequestHandler[], options: Partial<MockOptions> = {}) {
    const recorder = new Recorder();
    const mocked = await mockApi(page, { role: 'admin', ...options, extra: [...extra(recorder), ...(options.extra ?? [])] });
    return { recorder, ...mocked };
}
