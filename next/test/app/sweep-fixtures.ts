import type { RequestHandler } from 'msw';
import { http, HttpResponse } from 'msw';
import { adminHandlers } from './admin/admin-handlers';
import { Recorder } from './admin/admin-mocks';
import { lifecycleServers } from './admin/lifecycle-fixtures';
import { entries } from './admin/page-fixtures';
import { commandHandlers, initialState } from './command-org/command-mock';
import { requestHandlers } from './cmd-requests/handlers';
import { homeData } from './home/home-fixtures';
import { boardHandlers, infoState } from './info/info-mock';
import { docsHandlers } from './info/docs-mock';
import { apiUrl } from './mock-api';
import { modpackHandlers, defaultData } from './modpack/mock-modpack';
import { opsData, opsHandlers } from './ops-missions/handlers';
import { npcsHandlers } from './ops-servers/npcs-fixtures';
import { missions as serverMissions, runningServers, serversHandlers } from './ops-servers/servers-fixtures';
import { futureLoas } from './personnel/fixtures';
import { personnelMocks } from './personnel/personnel-mocks';
import { hartley, passkeys, ranks, whitlock } from './profile/profile-mock';
import { recruitmentApi } from './recruit-units/rec-mock';
import { airTroopUnit, unitsApi } from './recruit-units/units-fixtures';

const profiles = [hartley, whitlock];
const backups = entries.map((entry, index) => ({ ...entry, path: `D:\\Example\\Folder ${index + 1}` }));

function accountRoute(path: string, reply: (account: typeof hartley | typeof whitlock) => Response): RequestHandler {
    return http.get(`${apiUrl}/accounts/:id${path}`, ({ params }) => {
        const account = profiles.find(item => item.id === params.id);
        return account ? reply(account) : HttpResponse.json({ error: `Account ${params.id} not found`, statusCode: 404 }, { status: 404 });
    });
}

export function sweepHandlers(): RequestHandler[] {
    const info = infoState();
    const servers = runningServers().map(server => ({ ...server, serverOption: server.name === 'Main' ? 1 : 0 }));
    return [
        http.get(`${apiUrl}/gameservers`, () => HttpResponse.json({ servers, instanceCount: servers.filter(server => server.status.running).length, missions: serverMissions })),
        http.get(`${apiUrl}/gameservers/lifecycle`, () => HttpResponse.json(lifecycleServers)),
        http.post(`${apiUrl}/application/analytics/event`, () => new HttpResponse(null, { status: 200 })),
        http.get(`${apiUrl}/units/air-troop`, () => HttpResponse.json(airTroopUnit)),
        http.post(`${apiUrl}/auth/passkey/options`, () => HttpResponse.json({ flowId: 'none', options: { challenge: 'AAAA', rpId: '127.0.0.1', timeout: 1, userVerification: 'discouraged' } })),
        http.get(`${apiUrl}/backups/entries`, () => HttpResponse.json(backups)),
        ...opsHandlers(opsData()),
        ...commandHandlers(initialState(), []),
        ...requestHandlers([]),
        ...adminHandlers(new Recorder()),
        ...modpackHandlers(defaultData(), []),
        ...serversHandlers({}, []),
        ...npcsHandlers({}, []),
        http.get(`${apiUrl}/loa`, ({ request }) => new URL(request.url).searchParams.get('selectionMode') === 'Future' ? HttpResponse.json({ totalCount: futureLoas.length, data: futureLoas }) : undefined),
        ...personnelMocks().handlers,
        ...recruitmentApi().handlers,
        ...unitsApi(),
        ...homeData(),
        ...docsHandlers(info.docs),
        ...boardHandlers(info, []),
        accountRoute('/qualifications', () => HttpResponse.json({ medic: false, engineer: false })),
        accountRoute('/deployments', () => HttpResponse.json({ operations: 0, fieldHours: null, lastDeployed: null, mostPlayedMap: null, attendance: [], inField: { accuracyPercent: null, onFootMetres: 0, flownMetres: null, timesWounded: 0, timesUnconscious: 0, explosivesPlaced: 0 } })),
        accountRoute('', account => HttpResponse.json(account)),
        http.get(`${apiUrl}/passkeys`, () => HttpResponse.json(passkeys)),
        http.get(`${apiUrl}/ranks`, () => HttpResponse.json(ranks))
    ];
}
