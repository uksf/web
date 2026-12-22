import { expect, test, type Locator, type Page } from '@playwright/test';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { requestHandlers } from './cmd-requests/handlers';
import { commandHandlers, initialState } from './command-org/command-mock';
import { allow, expectHidden } from './feedback-harness';
import { apiUrl } from './mock-api';
import { opsData, opsHandlers } from './ops-missions/handlers';
import { npcsHandlers, wav } from './ops-servers/npcs-fixtures';
import { missions, offlineServers, serversHandlers } from './ops-servers/servers-fixtures';
import { teamspeakClients } from './profile/profile-mock';

const desktop = { width: 1440, height: 1600 };
const phone = { width: 390, height: 1400 };

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
type Case = { name: string; path: string; size?: typeof desktop; handlers: (secret: () => string) => RequestHandler[]; show: (page: Page) => Promise<unknown>; target: (page: Page) => Locator };

const refuse = (method: Method, path: string, secret: () => string) => http[method](`${apiUrl}${path}`, () => HttpResponse.json({ error: secret(), statusCode: 500, detailCode: 0, validation: null }, { status: 500 }));
const alert = (page: Page) => page.locator('#main').getByRole('alert');
const labelled = (name: string) => new RegExp(`${name}$`);
const click = (name: string) => (page: Page) => page.getByRole('button', { name: labelled(name) }).click();
const save = click('Save');

const servers = () => serversHandlers({ servers: offlineServers() }, []);
const quaternary = '/operations/servers?server=server-quaternary';
const reports = (secret: string) => [{ title: `Launch failed ${secret}`, detail: `at Uksf.Launch ${secret}`, error: true }];
const launchHandlers = (secret: () => string) => [
    http.post(`${apiUrl}/gameservers/:id/launch`, () => HttpResponse.json({ error: 'Mission validation failed', statusCode: 400, detailCode: 1, validation: { reports: reports(secret()) } }, { status: 400 })),
    ...servers()
];
const launch = async (page: Page) => {
    const detail = page.getByTestId('server-detail');
    await detail.getByRole('combobox', { name: 'Mission' }).click();
    await page.getByRole('option', { name: /kr_iron_wake_3/ }).click();
    await detail.getByRole('button', { name: 'Launch' }).click();
};
const reportHandlers = (secret: () => string) => [
    http.post(`${apiUrl}/missions/upload`, () => HttpResponse.json({ missions, missionReports: [{ mission: 'NewOp.Altis.pbo', reports: reports(secret()) }] })),
    ...servers()
];
const renameServer = async (page: Page) => {
    await page.getByLabel('Name', { exact: true }).fill('Outpost');
    await save(page);
};
const uploadMission = (page: Page) => page.getByLabel('Mission files').setInputFiles({ name: 'NewOp.Altis.pbo', mimeType: 'application/octet-stream', buffer: Buffer.from('pbo') });
const uploadVoice = async (page: Page) => {
    await page.getByLabel('Source sample').setInputFiles({ name: 'ivanov.wav', mimeType: 'audio/wav', buffer: wav(5) });
    await page.getByRole('button', { name: labelled('Upload') }).click();
};

const holdTraining = async (page: Page) => {
    await page.getByRole('button', { name: 'New request' }).click();
    const dialog = page.getByRole('dialog', { name: 'New request' });
    await dialog.getByRole('tab', { name: 'Update training' }).click();
    await dialog.getByRole('combobox', { name: 'Members' }).fill('Pte.Ellingham.O');
    await page.getByRole('option', { name: 'Pte.Ellingham.O' }).click();
};

const command = (method: Method, path: string) => (secret: () => string) => [refuse(method, path, secret), ...commandHandlers(initialState(), [])];
const add = (button: string, label: string) => async (page: Page) => {
    await click(button)(page);
    await page.getByLabel(label, { exact: true }).fill('Newcomer');
};

const campaign = '/operations/campaigns/c-kestrel';
const operation = `${campaign}/operations/o-iron`;
const mission = `${operation}/missions/m-iw3`;
const ops = (method: Method, path: string) => (secret: () => string) => [refuse(method, path, secret), ...opsHandlers(opsData())];
const remove = (name: string) => async (page: Page) => {
    await click(name)(page);
    await page.locator('.app-dialogs, [role=dialog]').getByRole('button', { name: labelled(name) }).click();
};

const teamspeak = (secret: () => string) => [
    refuse('post', '/accounts/:id/teamspeak/:client', secret),
    http.get(`${apiUrl}/teamspeak/online`, () => HttpResponse.json(teamspeakClients)),
    http.get(`${apiUrl}/teamspeak/:client`, () => new HttpResponse(null, { status: 200 }))
];
const failCode = async (page: Page) => {
    await page.getByRole('button', { name: /TeamSpeak$/ }).click();
    await page.getByRole('combobox', { name: 'TeamSpeak name' }).click();
    await page.getByRole('option', { name: 'Hartley laptop' }).click();
    await click('Request Code')(page);
    await page.getByLabel('Enter confirmation code').fill('abcdefghijklmnopqrstuvwx');
};

const cases: Case[] = [
    { name: 'a launch report title', path: quaternary, handlers: launchHandlers, show: launch, target: page => alert(page).locator('.rr b') },
    { name: 'a launch report detail', path: quaternary, handlers: launchHandlers, show: launch, target: page => alert(page).locator('.rr span') },
    { name: 'a mission upload report title', path: '/operations/servers', handlers: reportHandlers, show: uploadMission, target: page => page.getByRole('dialog').locator('.rr b') },
    { name: 'a mission upload report detail', path: '/operations/servers', handlers: reportHandlers, show: uploadMission, target: page => page.getByRole('dialog').locator('.rr span') },
    { name: 'a server save failure', path: `${quaternary}&edit=1`, handlers: secret => [refuse('patch', '/gameservers', secret), ...servers()], show: renameServer, target: alert },
    { name: 'a server name check fault', path: `${quaternary}&edit=1`, handlers: secret => [refuse('get', '/gameservers/available', secret), ...servers()], show: page => page.getByLabel('Name', { exact: true }).fill('Outpost'), target: page => page.locator('.sfx small.fe4') },
    { name: 'a voice upload failure', path: '/operations/npcs?upload=1', handlers: secret => [refuse('post', '/npcvoices', secret), ...npcsHandlers({}, [])], show: uploadVoice, target: alert },
    { name: 'a held training failure', path: '/command/requests', handlers: secret => [refuse('get', '/accounts/training', secret), ...requestHandlers([])], show: holdTraining, target: page => page.getByRole('dialog').getByRole('alert') },
    { name: 'a rank name check failure', path: '/command/ranks', handlers: command('post', '/ranks/:check'), show: add('Add rank', 'Name'), target: alert },
    { name: 'a phone rank name check failure', path: '/command/ranks', size: phone, handlers: command('post', '/ranks/:check'), show: add('Add rank', 'Name'), target: page => page.locator('.u7e') },
    { name: 'a role name check failure', path: '/command/roles', handlers: command('post', '/roles/:check'), show: add('Add role', 'Role name'), target: alert },
    { name: 'a training name check failure', path: '/command/training', handlers: command('get', '/trainings/check-unique'), show: add('Add training', 'Training'), target: alert },
    { name: 'a unit name check failure', path: '/command/units', handlers: command('get', '/units/exists/:check'), show: add('Add unit', 'Unit name'), target: page => page.locator('.u7e') },
    { name: 'a campaign save failure', path: `${campaign}/edit`, handlers: ops('put', '/campaigns'), show: save, target: alert },
    { name: 'an operation save failure', path: `${operation}/edit`, handlers: ops('put', '/campaigns/:id/operations/:operation'), show: save, target: alert },
    { name: 'a mission save failure', path: `${mission}/edit`, handlers: ops('put', '/campaigns/:id/operations/:operation/missions/:mission'), show: save, target: alert },
    { name: 'a mission delete failure', path: mission, handlers: ops('delete', '/campaigns/:id/operations/:operation/missions/:mission'), show: remove('Delete mission'), target: alert },
    { name: 'an intel save failure', path: `${mission}/intel/i-anvil/edit`, handlers: ops('put', '/intelpages'), show: save, target: alert },
    { name: 'an intel delete failure', path: `${mission}/intel/i-anvil`, handlers: ops('delete', '/intelpages/:id'), show: remove('Delete intel page'), target: alert },
    { name: 'a refused TeamSpeak code', path: '/profile', handlers: teamspeak, show: failCode, target: page => page.getByRole('dialog', { name: 'TeamSpeak did not connect' }).locator('p') }
];

for (const item of cases) {
    test(`${item.name} is hidden from the stored image and details`, async ({ page }) => {
        await page.setViewportSize(item.size ?? desktop);
        let current = '';
        const sent = await allow(page, [], { role: 'admin', extra: item.handlers(() => current) });
        const target = item.target(page);
        await expectHidden(page, sent, target, async secret => {
            current = secret;
            await page.goto(item.path);
            await expect(page.getByTestId('feedback-trigger')).toBeVisible();
            await item.show(page);
            await expect(target).toContainText(secret);
            await page.waitForLoadState('networkidle');
        });
    });
}
