import type { Page } from '@playwright/test';
import type { Role } from '../mock-api';
import type { OpsData } from './handlers';

type Pair = { board: string; width: number; height: number; path: string; role?: Role; data?: Partial<OpsData>; act?: (page: Page) => Promise<void>; full?: boolean };

const kestrel = '/operations/campaigns/c-kestrel';

export const boardPairs: Pair[] = [
    { board: 'Ops-01-Campaigns', width: 1440, height: 1300, path: kestrel },
    { board: 'Ops-02-Campaign', width: 1440, height: 760, path: '/operations/campaigns' },
    { board: 'Ops-34-Campaigns-empty', width: 1440, height: 700, path: '/operations/campaigns', data: { campaigns: [] } },
    { board: 'Ops-35-Campaign-not-found', width: 1440, height: 700, path: '/operations/campaigns/c-gone' },
    { board: 'Ops-36-Campaign-past', width: 1440, height: 1100, path: '/operations/campaigns/c-hollow' },
    { board: 'Mobile-120-Tablet-Campaigns', width: 768, height: 1400, path: kestrel },
    { board: 'Ops-04-New-campaign', width: 1440, height: 900, path: '/operations/campaigns/new' },
    { board: 'Ops-21-Edit-campaign', width: 1440, height: 1500, path: `${kestrel}/edit` },
    { board: 'Ops-03-Campaign-delete', width: 1440, height: 1500, path: `${kestrel}/edit`, act: page => page.getByRole('button', { name: 'Delete campaign' }).click() }
];
