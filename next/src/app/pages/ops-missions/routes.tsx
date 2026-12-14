import type { SectionRoutes } from '../../section-routes';
import { EditCampaignPage, NewCampaignPage } from './campaign-editor';
import { CampaignPage } from './campaign-page';
import { CampaignsPage } from './campaigns-page';

const campaign = '/operations/campaigns/:campaignId';

export const routes: SectionRoutes = [
    ['/operations/campaigns', CampaignsPage],
    ['/operations/campaigns/new', NewCampaignPage],
    [campaign, CampaignPage],
    [`${campaign}/edit`, EditCampaignPage]
];
