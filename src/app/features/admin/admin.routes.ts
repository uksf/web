import { Routes } from '@angular/router';
import { NgxPermissionsGuard } from 'ngx-permissions';
import { Permissions } from '@app/core/services/permissions';
import { loginRedirect } from '@app/login-redirect';

import { AdminPageComponent } from './components/admin-page/admin-page.component';
import { AdminLogsComponent } from './components/admin-logs/admin-logs.component';
import { AdminErrorLogsComponent } from './components/admin-error-logs/admin-error-logs.component';
import { AdminAuditLogsComponent } from './components/admin-audit-logs/admin-audit-logs.component';
import { AdminDiscordLogsComponent } from './components/admin-discord-logs/admin-discord-logs.component';
import { AdminLauncherLogsComponent } from './components/admin-launcher-logs/admin-launcher-logs.component';
import { AdminToolsComponent } from './components/admin-tools/admin-tools.component';
import { AdminVariablesComponent } from './components/admin-variables/admin-variables.component';
import { AdminServersComponent } from './components/admin-servers/admin-servers.component';
import { AdminBackupsComponent } from './components/admin-backups/admin-backups.component';
import { AdminDiscordChannelsComponent } from './components/admin-discord-channels/admin-discord-channels.component';
import { AdminResourcesComponent } from './components/admin-resources/admin-resources.component';
import { AdminLifecycleComponent } from './components/admin-lifecycle/admin-lifecycle.component';
import { AdminToolsService } from './services/admin-tools.service';
import { ResourcesService } from './services/resources.service';
import { InfrastructureService } from './services/infrastructure.service';
import { LogsService } from './services/logs.service';
import { VariablesService } from './services/variables.service';
import { BackupsService } from './services/backups.service';
import { DiscordChannelContentsService } from './services/discord-channel-contents.service';

const adminPermissions = {
    only: Permissions.ADMIN,
    except: Permissions.UNLOGGED,
    redirectTo: {
        ADMIN: '/home',
        UNLOGGED: loginRedirect,
        default: '/home'
    }
};

export const ADMIN_ROUTES: Routes = [
    {
        path: '',
        component: AdminPageComponent,
        providers: [AdminToolsService, InfrastructureService, LogsService, VariablesService, BackupsService, DiscordChannelContentsService, ResourcesService],
        children: [
            {
                path: '',
                redirectTo: 'audit',
                pathMatch: 'full'
            },
            {
                path: 'logs',
                component: AdminLogsComponent,
                data: { permissions: adminPermissions },
                canActivate: [NgxPermissionsGuard]
            },
            {
                path: 'errors',
                component: AdminErrorLogsComponent,
                data: { permissions: adminPermissions },
                canActivate: [NgxPermissionsGuard]
            },
            {
                path: 'audit',
                component: AdminAuditLogsComponent,
                data: { permissions: adminPermissions },
                canActivate: [NgxPermissionsGuard]
            },
            {
                path: 'discord',
                component: AdminDiscordLogsComponent,
                data: { permissions: adminPermissions },
                canActivate: [NgxPermissionsGuard]
            },
            {
                path: 'launcher',
                component: AdminLauncherLogsComponent,
                data: { permissions: adminPermissions },
                canActivate: [NgxPermissionsGuard]
            },
            {
                path: 'tools',
                component: AdminToolsComponent,
                data: { permissions: adminPermissions },
                canActivate: [NgxPermissionsGuard]
            },
            {
                path: 'variables',
                component: AdminVariablesComponent,
                data: { permissions: adminPermissions },
                canActivate: [NgxPermissionsGuard]
            },
            {
                path: 'servers',
                component: AdminServersComponent,
                data: { permissions: adminPermissions },
                canActivate: [NgxPermissionsGuard]
            },
            {
                path: 'backups',
                component: AdminBackupsComponent,
                data: { permissions: adminPermissions },
                canActivate: [NgxPermissionsGuard]
            },
            {
                path: 'lifecycle',
                component: AdminLifecycleComponent,
                data: { permissions: adminPermissions },
                canActivate: [NgxPermissionsGuard]
            },
            {
                path: 'resources',
                component: AdminResourcesComponent,
                data: { permissions: adminPermissions },
                canActivate: [NgxPermissionsGuard]
            },
            {
                path: 'channels',
                component: AdminDiscordChannelsComponent,
                data: { permissions: adminPermissions },
                canActivate: [NgxPermissionsGuard]
            }
        ]
    }
];
