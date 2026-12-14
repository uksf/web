import type { SectionRoutes } from '../../section-routes';
import { AarPage } from './aar-page';
import { EditCampaignPage, NewCampaignPage } from './campaign-editor';
import { CampaignPage } from './campaign-page';
import { CampaignsPage } from './campaigns-page';
import { IntelEditPage, IntelNewPage, IntelViewPage } from './intel-pages';
import { EditMissionPage, NewMissionPage, WarnoPage } from './mission-editor';
import { MissionPage } from './mission-page';
import { MissionsFilesPage } from './missions-files-page';
import { EditOperationPage, NewOperationPage } from './operation-editor';
import { OperationPage } from './operation-page';

const campaign = '/operations/campaigns/:campaignId';
const operation = `${campaign}/operations/:operationId`;
const mission = `${operation}/missions/:missionId`;

const intel = (owner: string): SectionRoutes => [
    [`${owner}/intel/new`, IntelNewPage],
    [`${owner}/intel/:intelId`, IntelViewPage],
    [`${owner}/intel/:intelId/edit`, IntelEditPage]
];

export const routes: SectionRoutes = [
    ['/operations/campaigns', CampaignsPage],
    ['/operations/missions', MissionsFilesPage],
    ['/operations/aar', AarPage],
    ['/operations/campaigns/new', NewCampaignPage],
    [campaign, CampaignPage],
    [`${campaign}/edit`, EditCampaignPage],
    [`${campaign}/operations/new`, NewOperationPage],
    [operation, OperationPage],
    [`${operation}/edit`, EditOperationPage],
    [`${operation}/missions/new`, NewMissionPage],
    [mission, MissionPage],
    [`${mission}/edit`, EditMissionPage],
    [`${mission}/warno`, WarnoPage],
    ...intel(campaign),
    ...intel(operation),
    ...intel(mission)
];
