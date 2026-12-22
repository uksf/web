import type { Page } from '@playwright/test';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { apiUrl, mockApi, type Role } from '../mock-api';
import { devBuilds, gameData, rcBuilds, releases, summary, updatedDates, workshopMods } from './fixtures';

export type Sent = { method: string; path: string; body: unknown };

export type ModpackData = {
    releases: unknown[];
    devBuilds: ReturnType<typeof devBuilds>;
    rcBuilds: ReturnType<typeof rcBuilds>;
    mods: unknown[];
    branches: string[];
};

export const defaultData = (): ModpackData => ({ releases: releases(), devBuilds: devBuilds(), rcBuilds: rcBuilds(), mods: workshopMods(), branches: ['main', 'feat/typhoon-damage', 'fix/hud-units'] });

async function read(request: Request): Promise<unknown> {
    const text = await request.text();
    return text ? JSON.parse(text) : null;
}

export function modpackHandlers(data: ModpackData, sent: Sent[], overrides: RequestHandler[] = []): RequestHandler[] {
    const record = async (request: Request) => {
        sent.push({ method: request.method, path: decodeURIComponent(new URL(request.url).pathname), body: await read(request) });
        return new HttpResponse(null, { status: 200 });
    };
    const allBuilds = () => [...data.devBuilds, ...data.rcBuilds];
    return [
        ...overrides,
        http.get(`${apiUrl}/modpack/releases`, () => HttpResponse.json(data.releases)),
        http.get(`${apiUrl}/modpack/gamedata`, () => HttpResponse.json(gameData)),
        http.get(`${apiUrl}/modpack/builds`, () => HttpResponse.json(data.devBuilds.map(summary))),
        http.get(`${apiUrl}/modpack/rcs`, () => HttpResponse.json(data.rcBuilds.map(summary))),
        http.get(`${apiUrl}/modpack/builds/:id`, ({ params }) => {
            const build = allBuilds().find(item => item.id === params.id);
            return build ? HttpResponse.json(build) : HttpResponse.json({ error: 'Build not found', statusCode: 404 }, { status: 404 });
        }),
        http.get(`${apiUrl}/displayName/:id`, () => HttpResponse.json('SqnLdr.Hartley.J')),
        http.get(`${apiUrl}/github/branches`, () => HttpResponse.json(data.branches)),
        http.get(`${apiUrl}/workshop`, () => HttpResponse.json(data.mods)),
        http.get(`${apiUrl}/workshop/updatedDates`, () => HttpResponse.json(updatedDates)),
        http.get(`${apiUrl}/workshop/:id`, ({ params }) => HttpResponse.json((data.mods as { id: string }[]).find(item => item.id === params.id))),
        http.post(`${apiUrl}/modpack/newbuild`, async ({ request }) => { await record(request); return HttpResponse.json({ id: 'build-created' }); }),
        http.post(`${apiUrl}/modpack/builds/:id/rebuild`, async ({ request }) => { await record(request); return HttpResponse.json({ id: 'build-rebuilt' }); }),
        http.post(`${apiUrl}/modpack/*`, ({ request }) => record(request)),
        http.put(`${apiUrl}/modpack/*`, ({ request }) => record(request)),
        http.patch(`${apiUrl}/modpack/*`, async ({ request }) => { const body = await read(request.clone()); await record(request); return HttpResponse.json(body); }),
        http.post(`${apiUrl}/workshop`, ({ request }) => record(request)),
        http.post(`${apiUrl}/workshop/*`, ({ request }) => record(request)),
        http.delete(`${apiUrl}/workshop/*`, ({ request }) => record(request))
    ];
}

export async function mockModpack(page: Page, role: Role, change: (data: ModpackData) => void = () => undefined, overrides: RequestHandler[] = []) {
    const data = defaultData();
    change(data);
    const sent: Sent[] = [];
    const api = await mockApi(page, { role, extra: modpackHandlers(data, sent, overrides) });
    return { ...api, data, sent };
}
