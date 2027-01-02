import { http, HttpResponse, type RequestHandler } from 'msw';
import { apiUrl } from '../mock-api';

export type MissionFixture = { id: string; title: string; scheduledTime: string; missionName?: string; warno?: string; status?: number; launchedAt?: string | null; serverName?: string; launchedServerId?: string | null; ao?: { name: string; x: number; y: number; radius: number | null; terrain: string; worldSize: number | null; source: number; grid?: string | null } | null };

export const ironWake2: MissionFixture = { id: 'm2', title: 'Iron Wake 2', scheduledTime: '2026-11-07T19:30:00Z', missionName: 'kr_iron_wake_2.Altis', warno: '<h3>1. Situation</h3>', serverName: 'UKSF Main server' };
export const ironWake1: MissionFixture = { id: 'm1', title: 'Iron Wake 1', scheduledTime: '2026-10-31T19:30:00Z', missionName: 'kr_iron_wake_1.Altis', status: 1, serverName: 'UKSF Main server' };
export const liveIronWake2: MissionFixture = { ...ironWake2, launchedAt: '2026-11-07T19:30:00Z', launchedServerId: 's-main' };
export const mainServer = { id: 's-main', name: 'UKSF Main server', status: { running: true, startedAt: '2026-11-07T19:30:00Z', mission: 'kr_iron_wake_2', map: 'Altis', ao: null } };
export const runningMain = (): RequestHandler => http.get(`${apiUrl}/gameservers`, () => HttpResponse.json({ servers: [mainServer] }));

export const homeNow = new Date('2026-11-04T20:30:00Z');
export const liveNow = new Date('2026-11-07T20:42:00Z');

export function scheduleHandlers(missions: MissionFixture[], campaignStatus = 0): RequestHandler[] {
    return [
        http.get(`${apiUrl}/campaigns`, () => HttpResponse.json([{ id: 'c1', name: 'Iron Wake', status: campaignStatus }, { id: 'c0', name: 'Old Hand', status: 1 }])),
        http.get(`${apiUrl}/campaigns/c1/operations`, () => HttpResponse.json([{ id: 'o1', campaignId: 'c1', title: 'Iron Wake', status: 1 }])),
        http.get(`${apiUrl}/campaigns/c1/missions`, () => HttpResponse.json(missions.map(({ serverName, warno, ...mission }) => ({ mission: { operationId: 'o1', status: 0, launchedAt: null, ...mission }, missionFileState: 1, serverName, hasWarno: !!warno }))))
    ];
}

export const review = (state: number, id = 'admin-1') => ({ data: { id: `r-${id}-${state}` }, reviews: [{ id, name: 'SqnLdr.Hartley.J', state }, { id: 'other', name: 'Maj.Ashworth.R', state: 2 }] });

export function actionHandlers(requests: unknown[], applications: unknown[]): RequestHandler[] {
    return [
        http.get(`${apiUrl}/commandrequests`, () => HttpResponse.json({ myRequests: requests, otherRequests: [] })),
        http.get(`${apiUrl}/recruitment/applications/active`, () => HttpResponse.json(applications))
    ];
}

export const pendingActions = () => actionHandlers([review(2), review(2), review(0)], [{ account: { id: 'applicant-1', application: { recruiter: 'admin-1' } } }, { account: { id: 'applicant-2', application: { recruiter: 'someone-else' } } }]);
export const clearActions = () => actionHandlers([review(0)], [{ account: { id: 'applicant-2', application: { recruiter: 'someone-else' } } }]);

export const fundingMonths = {
    short: { raisedPence: 7200, targetPence: 10000, percentage: 72, payerCount: 9, daysLeft: 19, monthName: 'November', donateUrl: 'https://www.paypal.com/donate/?hosted_button_id=UKSF' },
    start: { raisedPence: 1000, targetPence: 10000, percentage: 10, payerCount: 1, daysLeft: 29, monthName: 'December', donateUrl: 'https://www.paypal.com/donate/?hosted_button_id=UKSF' },
    met: { raisedPence: 10000, targetPence: 10000, percentage: 100, payerCount: 14, daysLeft: 12, monthName: 'December', donateUrl: 'https://www.paypal.com/donate/?hosted_button_id=UKSF' },
    over: { raisedPence: 12300, targetPence: 10000, percentage: 123, payerCount: 17, daysLeft: 5, monthName: 'December', donateUrl: 'https://www.paypal.com/donate/?hosted_button_id=UKSF' }
};

export const fundingHandler = (month: unknown = fundingMonths.short): RequestHandler => http.get(`${apiUrl}/funding`, () => HttpResponse.json(month));

export const homeData = (missions: MissionFixture[] = [ironWake1, ironWake2]) => [...scheduleHandlers(missions), ...pendingActions(), fundingHandler()];
