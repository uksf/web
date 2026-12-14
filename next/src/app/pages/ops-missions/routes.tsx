import type { SectionRoutes } from '../../section-routes';
import { CampaignPage } from './campaign-page';
import { CampaignsPage } from './campaigns-page';

const campaign = '/operations/campaigns/:campaignId';

export const routes: SectionRoutes = [
    ['/operations/campaigns', CampaignsPage],
    [campaign, CampaignPage]
];
