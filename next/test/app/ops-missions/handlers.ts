import { http, HttpResponse, type RequestHandler } from 'msw';
import { apiUrl } from '../mock-api';
import * as data from './fixtures';

export type Sent = { method: string; path: string; body: unknown };

export type OpsData = {
    campaigns: typeof data.campaigns;
    operations: typeof data.operations;
    missions: typeof data.missions;
    intel: typeof data.intel;
    active: ReturnType<typeof data.archivedFiles>;
    archived: ReturnType<typeof data.archivedFiles>;
};

export function opsData(overrides: Partial<OpsData> = {}): OpsData {
    return { campaigns: [...data.campaigns], operations: [...data.operations], missions: [...data.missions], intel: [...data.intel], active: [...data.activeFiles], archived: data.archivedFiles(14), ...overrides };
}

const missing = (error: string) => HttpResponse.json({ error, statusCode: 404, detailCode: 0, validation: null }, { status: 404 });

export function opsHandlers(state: OpsData, sent: Sent[] = []): RequestHandler[] {
    const record = async (request: Request) => {
        const url = new URL(request.url);
        const raw = request.method === 'GET' || request.method === 'DELETE' ? '' : await request.clone().text();
        let body: unknown = raw;
        try { body = raw ? JSON.parse(raw) : undefined; } catch { body = raw; }
        sent.push({ method: request.method, path: url.pathname + url.search, body });
    };
    const ok = async ({ request }: { request: Request }) => { await record(request); return new HttpResponse(null, { status: 200 }); };
    return [
        http.get(`${apiUrl}/campaigns`, () => HttpResponse.json(state.campaigns)),
        http.get(`${apiUrl}/campaigns/:id`, ({ params }) => { const found = state.campaigns.find(item => item.id === params.id); return found ? HttpResponse.json(found) : missing('Campaign not found'); }),
        http.post(`${apiUrl}/campaigns`, ok),
        http.put(`${apiUrl}/campaigns`, ok),
        http.delete(`${apiUrl}/campaigns/:id`, ok),
        http.get(`${apiUrl}/campaigns/:id/operations`, ({ params }) => HttpResponse.json(state.operations.filter(item => item.campaignId === params.id))),
        http.get(`${apiUrl}/campaigns/:id/operations/:operationId`, ({ params }) => { const found = state.operations.find(item => item.id === params.operationId); return found ? HttpResponse.json(found) : missing('Operation not found'); }),
        http.post(`${apiUrl}/campaigns/:id/operations`, ok),
        http.put(`${apiUrl}/campaigns/:id/operations/:operationId`, ok),
        http.delete(`${apiUrl}/campaigns/:id/operations/:operationId`, ok),
        http.get(`${apiUrl}/campaigns/:id/missions`, ({ params, request }) => { const ids = state.operations.filter(item => item.campaignId === params.id).map(item => item.id); const found = state.missions.filter(dto => ids.includes(dto.mission.operationId)); return HttpResponse.json(new URL(request.url).searchParams.get('summary') === 'true' ? found.map(dto => ({ ...dto, hasWarno: !!dto.mission.warno, mission: { ...dto.mission, warno: null } })) : found); }),
        http.get(`${apiUrl}/campaigns/:id/operations/:operationId/missions`, ({ params }) => HttpResponse.json(state.missions.filter(dto => dto.mission.operationId === params.operationId))),
        http.get(`${apiUrl}/campaigns/:id/operations/:operationId/missions/:missionId`, ({ params }) => { const found = state.missions.find(dto => dto.mission.id === params.missionId); return found ? HttpResponse.json(found) : missing('Mission not found'); }),
        http.post(`${apiUrl}/campaigns/:id/operations/:operationId/missions/:missionId/launch`, async ({ request }) => { await record(request); return HttpResponse.json([]); }),
        http.post(`${apiUrl}/campaigns/:id/operations/:operationId/missions`, ok),
        http.put(`${apiUrl}/campaigns/:id/operations/:operationId/missions/:missionId`, ok),
        http.delete(`${apiUrl}/campaigns/:id/operations/:operationId/missions/:missionId`, ok),
        http.get(`${apiUrl}/intelpages`, ({ request }) => { const url = new URL(request.url); return HttpResponse.json(state.intel.filter(page => String(page.scope) === url.searchParams.get('scope') && page.ownerId === url.searchParams.get('ownerId'))); }),
        http.post(`${apiUrl}/intelpages`, ok),
        http.put(`${apiUrl}/intelpages`, ok),
        http.delete(`${apiUrl}/intelpages/:id`, ok),
        http.get(`${apiUrl}/gameservers`, () => HttpResponse.json({ servers: data.servers, instanceCount: 0, missions: state.active })),
        http.get(`${apiUrl}/missions`, () => HttpResponse.json(state.active)),
        http.get(`${apiUrl}/missions/archived`, () => HttpResponse.json(state.archived)),
        http.post(`${apiUrl}/missions/upload`, async ({ request }) => {
            const names = [...(await request.formData()).keys()];
            sent.push({ method: 'POST', path: '/missions/upload', body: names });
            const warning = { title: 'Missing respawn marker', detail: 'Add a respawn_west marker', error: false };
            const error = { title: 'Mission has no playable units', detail: 'Add at least one playable unit', error: true };
            const reports = (name: string) => name.includes('err') ? [error, warning] : name.includes('warn') ? [warning] : [];
            return HttpResponse.json({ missions: state.active, missionReports: names.map(name => ({ mission: name, reports: reports(name) })) });
        }),
        http.post(`${apiUrl}/missions/:file/archive`, ok),
        http.post(`${apiUrl}/missions/:file/restore`, ok),
        http.delete(`${apiUrl}/missions/:file`, ok),
        http.get(`${apiUrl}/missions/:file/download`, () => new HttpResponse('pbo', { status: 200, headers: { 'content-type': 'application/octet-stream' } })),
        http.get(`${apiUrl}/ocap/embed-token`, () => HttpResponse.json({ token: 'embed-token', role: 'member', steamId: '1' }))
    ];
}
