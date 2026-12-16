import { http, HttpResponse, type RequestHandler } from 'msw';
import { apiUrl } from '../mock-api';

export const fixedNow = new Date('2026-12-12T20:00:00Z');
const at = (seconds: number) => new Date(fixedNow.getTime() - seconds * 1000).toISOString();

const mod = (name: string, root = 'C:/Arma/Release') => ({ name, path: `${root}/${name}` });
export const clientMods = ['@CBA_A3', '@CUP_Terrains_Core', '@CUP_Terrains_Maps', '@CUP_Units', '@CUP_Vehicles', '@CUP_Weapons', '@Kapaulio', '@uksf', '@uksf_ace', '@uksf_acre2', '@uksf_air', '@uksf_dependencies'];
export const players = ['Pte.Ellingham.O', 'LCpl.Moss.T', 'Cpl.Okafor.D', 'Tpr.Vance.R', 'Sgt.Reyes.M', 'Pte.Iqbal.S', 'Tpr.Kerr.A', 'Pte.Dunmore.L', 'LCpl.Hale.B', 'Tpr.Price.W', 'Pte.Byrne.C', 'Cpl.Novak.E', ...Array.from({ length: 12 }, (_, index) => `Pte.Reserve${index + 1}.X`)];

type Status = { running?: boolean; launching?: boolean; stopPhase?: number; startedAt?: string | null; players?: string[]; map?: string; mission?: string; killAllowedAt?: string | null };

export function server(index: number, name: string, status: Status = {}, extra: Record<string, unknown> = {}) {
    return {
        id: `server-${name.toLowerCase()}`, name, hostName: `UKSF | ${name}`, port: 2302 + index * 10, apiPort: 6000 + index * 100, numberHeadlessClients: 1,
        profileName: `${name}Server`, password: 'entry-pass', adminPassword: 'admin-pass-1', environment: 0, serverOption: 0, launchedBy: null,
        mods: clientMods.map(item => mod(item)), serverMods: [mod('@uksf_server')], logSources: [{ name: 'Server', isServer: true }, { name: 'HC1', isServer: false }],
        status: { map: status.map ?? null, maxPlayers: status.running ? '40' : null, mission: status.mission ?? null, players: status.players ?? [], running: !!status.running, launching: !!status.launching, stopPhase: status.stopPhase ?? 0, killAllowedAt: status.killAllowedAt ?? null, startedAt: status.startedAt === undefined ? (status.running ? at(6137) : null) : status.startedAt },
        ...extra
    };
}

export type MockServer = ReturnType<typeof server>;

export const runningServers = (): MockServer[] => [
    server(0, 'Main', { running: true, map: 'Chernarus', mission: 'kr_iron_wake_3', players: players.slice(0, 24) }, { launchedBy: 'Scheduler' }),
    server(2, 'Secondary', { launching: true }, { launchedBy: 'Cpl.Okafor.D' }),
    server(3, 'Tertiary', { running: true, stopPhase: 2, map: 'Altis', mission: 'UKSFAltisOps', startedAt: at(11444), killAllowedAt: at(30) }, { numberHeadlessClients: 0 }),
    server(4, 'Quaternary'),
    server(5, 'HALO'),
    server(6, 'Vanilla'),
    server(7, 'Dev', { running: true, startedAt: null }, { environment: 2 }),
    server(9, 'RC', {}, { environment: 1, hostName: 'UKSF | Release Candidate', profileName: 'RcServer' })
];

export const offlineServers = (): MockServer[] => runningServers().map(item => ({ ...item, status: { ...item.status, running: false, launching: false, stopPhase: 0, startedAt: null, players: [], map: null, mission: null } }));

const missionAt = (days: number) => new Date(fixedNow.getTime() - days * 86400000).toISOString();
export const missions = [
    { name: 'kr_iron_wake_3', map: 'Chernarus', path: 'kr_iron_wake_3.Chernarus.pbo', size: 1, lastModified: missionAt(0) },
    { name: 'kr_iron_wake_2', map: 'Chernarus', path: 'kr_iron_wake_2.Chernarus.pbo', size: 1, lastModified: missionAt(7) },
    { name: 'NPCVoiceTest', map: 'VR', path: 'NPCVoiceTest.VR.pbo', size: 1, lastModified: missionAt(9) },
    { name: 'kr_iron_wake_1', map: 'Chernarus', path: 'kr_iron_wake_1.Chernarus.pbo', size: 1, lastModified: missionAt(14) },
    { name: 'UKSFATCourseV2', map: 'Altis', path: 'UKSFATCourseV2.Altis.pbo', size: 1, lastModified: missionAt(17) },
    { name: 'Fieldcraft_week1', map: 'Takistan', path: 'Fieldcraft_week1.Takistan.pbo', size: 1, lastModified: missionAt(21) },
    ...Array.from({ length: 112 }, (_, index) => ({ name: `Archive_${index + 1}`, map: 'Stratis', path: `Archive_${index + 1}.Stratis.pbo`, size: 1, lastModified: missionAt(30 + index) }))
];

export const availableMods = ['@CBA_A3', '@AH-64D', '@CUP_Terrains_Core', '@CUP_Terrains_Maps', '@CUP_Units', '@CUP_Vehicles', '@CUP_Weapons', '@intercept', '@Kapaulio', '@uksf', '@uksf_ace', '@uksf_acre2', '@uksf_air', '@uksf_dependencies', '@uksf_server', '@zen'].map(name => mod(name));

export const failedLaunch = {
    error: 'Mission validation failed', statusCode: 400, detailCode: 1,
    validation: { reports: [{ title: 'maxPlayers in description.ext is missing', detail: 'This item is required for the mission to launch', error: true }, { title: 'Loading image was different', detail: 'The loading image uksf.paa was replaced with the default UKSF image', error: false }] }
};
export const launchWarnings = [{ title: 'Excess headless client slots dropped', detail: 'The mission has 3 headless client slots but Quaternary configures 1. Dropped HC2, HC3', error: false }];

export type Call = { method: string; path: string; body: unknown };
export type ServersMock = { servers?: MockServer[]; disabled?: boolean; failList?: boolean; launch?: (body: unknown) => Response; extra?: RequestHandler[] };

async function bodyOf(request: Request): Promise<unknown> {
    const text = await request.text();
    if (!text) return undefined;
    try { return JSON.parse(text); } catch { return text; }
}

export function serversHandlers(options: ServersMock, calls: Call[]): RequestHandler[] {
    const list = options.servers ?? runningServers();
    const record = async (request: Request) => { const url = new URL(request.url); calls.push({ method: request.method, path: `${url.pathname}${url.search}`, body: request.headers.get('content-type')?.includes('multipart') ? 'form' : await bodyOf(request) }); };
    return [
        ...(options.extra ?? []),
        http.get(`${apiUrl}/gameservers`, () => options.failList ? HttpResponse.json({ error: 'Database unavailable', statusCode: 500 }, { status: 500 }) : HttpResponse.json({ servers: list, instanceCount: list.filter(item => item.status.running).length, missions })),
        http.get(`${apiUrl}/displayName/:id`, ({ params }) => HttpResponse.json(String(params.id))),
        http.get(`${apiUrl}/gameservers/available`, async ({ request }) => {
            await record(request);
            const url = new URL(request.url);
            const name = url.searchParams.get('name');
            const id = url.searchParams.get('id');
            if (name === 'killall' || name === 'disabled') return HttpResponse.json({ error: `${name} is a reserved server name`, statusCode: 400 }, { status: 400 });
            return HttpResponse.json(list.some(item => item.id !== id && (item.name === name || String(item.apiPort) === name)));
        }),
        http.get(`${apiUrl}/gameservers/killall`, () => HttpResponse.json([{ processId: 4101, startedAt: fixedNow.toISOString(), bootId: 'boot-a', startTicks: 8101 }])),
        http.get(`${apiUrl}/gameservers/disabled`, () => HttpResponse.json(!!options.disabled)),
        http.get(`${apiUrl}/gameservers/:id/mods`, () => HttpResponse.json(availableMods)),
        http.get(`${apiUrl}/gameservers/:id`, async ({ request, params }) => {
            await record(request);
            const server = list.find(item => item.id === params.id);
            return HttpResponse.json(server ? { ...server, password: 'stored-pass', adminPassword: 'stored-admin' } : null, { status: server ? 200 : 404 });
        }),
        http.post(`${apiUrl}/gameservers/:id/launch`, async ({ request }) => { const body = await bodyOf(request.clone()); await record(request); return options.launch ? options.launch(body) : HttpResponse.json([]); }),
        http.post(`${apiUrl}/missions/upload`, async ({ request }) => { await record(request); return HttpResponse.json({ missions, missionReports: [{ mission: 'NewOp.Altis.pbo', reports: [] }] }); }),
        http.post(`${apiUrl}/gameservers/:value`, async ({ request, params }) => {
            if (params.value === 'disabled' || params.value === 'killall') { await record(request); return HttpResponse.json(null); }
            return HttpResponse.json(list.find(item => item.name === params.value || String(item.apiPort) === params.value) ?? null);
        }),
        http.post(`${apiUrl}/gameservers/:id/mods`, async ({ request }) => { await record(request); return HttpResponse.json(null); }),
        http.post(`${apiUrl}/gameservers/:id/:action`, async ({ request }) => { await record(request); return HttpResponse.json(null); }),
        http.put(`${apiUrl}/gameservers`, async ({ request }) => { await record(request); return HttpResponse.json(null); }),
        http.patch(`${apiUrl}/gameservers`, async ({ request }) => { await record(request); return HttpResponse.json(false); }),
        http.patch(`${apiUrl}/gameservers/order`, async ({ request }) => { await record(request); return HttpResponse.json(null); }),
        http.delete(`${apiUrl}/gameservers/:id`, async ({ request }) => { await record(request); return HttpResponse.json(null); })
    ];
}
