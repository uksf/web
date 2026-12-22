import type { SectionRoutes } from '../../section-routes';
import { BackupsPage } from './backups-page';
import { ChannelsPage } from './channels-page';
import { LifecyclePage } from './lifecycle-page';
import { AuditPage, DiscordPage, ErrorsPage, LogsPage } from './log-pages';
import { ResourcesPage } from './resources-page';
import { ServersPage } from './servers-page';
import { ToolsPage } from './tools-page';
import { VariablesPage } from './variables-page';

export const routes: SectionRoutes = [
    ['/admin/audit', AuditPage],
    ['/admin/errors', ErrorsPage],
    ['/admin/logs', LogsPage],
    ['/admin/discord', DiscordPage],
    ['/admin/tools', ToolsPage],
    ['/admin/variables', VariablesPage],
    ['/admin/servers', ServersPage],
    ['/admin/backups', BackupsPage],
    ['/admin/channels', ChannelsPage],
    ['/admin/resources', ResourcesPage],
    ['/admin/lifecycle', LifecyclePage]
];
