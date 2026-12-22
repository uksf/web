import type { Page } from '@playwright/test';
import { opsBoards } from '../../../src/ops-missions-boards';
import type { Role } from '../mock-api';
import { archivedFiles } from './fixtures';
import type { OpsData } from './handlers';

type Shot = { path: string; role?: Role; data?: Partial<OpsData>; full?: boolean; act?: (page: Page) => Promise<void> };
type Pair = Shot & { board: string; width: number; height: number };

const kestrel = '/operations/campaigns/c-kestrel';
const iron = `${kestrel}/operations/o-iron`;
const iw3 = `${iron}/missions/m-iw3`;
const iw5 = `${iron}/missions/m-iw5`;
const click = (name: string | RegExp, role: 'button' | 'link' = 'button') => async (page: Page) => { await page.getByRole(role, { name }).first().click(); };

async function uploading(page: Page) {
    await page.route('**/missions/upload', () => undefined);
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Upload missions' }).click();
    await (await chooser).setFiles({ name: 'kr_iron_wake_4.Chernarus.pbo', mimeType: 'application/octet-stream', buffer: Buffer.from('pbo') });
    await page.getByText('Uploading kr_iron_wake_4.Chernarus').waitFor();
}

const shots: Record<string, Shot> = {
    'Ops-01-Campaigns': { path: kestrel },
    'Ops-02-Campaign': { path: '/operations/campaigns' },
    'Ops-34-Campaigns-empty': { path: '/operations/campaigns', data: { campaigns: [] } },
    'Ops-35-Campaign-not-found': { path: '/operations/campaigns/c-gone' },
    'Ops-36-Campaign-past': { path: '/operations/campaigns/c-hollow' },
    'Ops-05-Operation': { path: iron },
    'Ops-08-Mission': { path: iw3 },
    'Ops-41-Operation-menu': { path: iw3, act: click(/^Operation/) },
    'Ops-42-Mission-menu': { path: iw3, act: click(/^Mission/) },
    'Ops-37-Mission-played': { path: `${iron}/missions/m-iw2` },
    'Ops-38-WARNO-none': { path: iw5 },
    'Ops-44-Mission-delete': { path: iw3, act: click('Delete mission') },
    'Ops-26-Intel': { path: `${iw3}/intel/i-anvil` },
    'Ops-48-Intel-delete': { path: `${iw3}/intel/i-anvil`, act: click('Delete intel page') },
    'Ops-04-New-campaign': { path: '/operations/campaigns/new' },
    'Ops-21-Edit-campaign': { path: `${kestrel}/edit` },
    'Ops-03-Campaign-delete': { path: `${kestrel}/edit`, act: click('Delete campaign') },
    'Ops-22-New-operation': { path: `${kestrel}/operations/new` },
    'Ops-07-Edit-operation': { path: `${iron}/edit` },
    'Ops-43-Operation-delete': { path: `${iron}/edit`, act: click('Delete operation') },
    'Ops-23-New-mission': { path: `${iron}/missions/new` },
    'Ops-24-Edit-mission': { path: `${iw3}/edit` },
    'Ops-25-WARNO-edit': { path: `${iw5}/warno` },
    'Ops-10-New-intel': { path: `${iw3}/intel/new` },
    'Ops-49-Edit-intel': { path: `${iw3}/intel/i-anvil/edit` },
    'Mobile-120-Tablet-Campaigns': { path: kestrel },
    'Mobile-121-Tablet-Operation': { path: iron },
    'Mobile-17-Phone-Campaigns': { path: kestrel },
    'Mobile-18-Phone-Operation': { path: iron },
    'Mobile-86-Phone-Mission': { path: iw3 },
    'Mobile-130-Phone-Intel': { path: `${iw3}/intel/i-anvil` },
    'Mobile-87-Phone-Mission-edit': { path: `${iw3}/edit` },
    'Ops-12-Missions': { path: '/operations/missions' },
    'W-Ops-12-Missions-fix': { path: '/operations/missions' },
    'Ops-45-Missions-archived': { path: '/operations/missions?view=archived' },
    'Ops-46-Missions-delete': { path: '/operations/missions', act: click('Delete kr_iron_wake_3') },
    'Ops-47-Missions-scrolled': { path: '/operations/missions?view=archived', data: { archived: archivedFiles(80) }, full: false, act: async page => { await page.locator('#main').hover(); await page.mouse.wheel(0, 1200); await page.locator('.is-scrolled').waitFor(); } },
    'Ops-13-Missions-grouped': { path: '/operations/missions?group=map', act: async page => { await page.locator('.fh3', { hasText: 'Chernarus' }).click(); } },
    'Ops-27-Missions-uploading': { path: '/operations/missions', act: uploading },
    'Ops-28-Missions-drop': { path: '/operations/missions', act: async page => { await page.locator('.mission-files-page').dispatchEvent('dragover'); } },
    'Ops-29-Missions-no-match': { path: '/operations/missions?filter=sumava' },
    'Mobile-88-Phone-Missions': { path: '/operations/missions' },
    'Ops-11-AAR': { path: '/operations/aar' }
};

export const boardPairs: Pair[] = opsBoards.filter(board => shots[board.id] && (!process.env.OPS_BOARDS || process.env.OPS_BOARDS.split(',').includes(board.id))).map(board => ({ board: board.id, width: board.width, height: board.height, ...shots[board.id] }));
