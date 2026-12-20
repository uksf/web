import { Routes } from '@angular/router';
import { NgxPermissionsGuard } from 'ngx-permissions';
import { Permissions } from '@app/core/services/permissions';
import { loginRedirect } from '@app/login-redirect';
import { UnitsPageComponent } from './components/units-page/units-page.component';
import { UnitsOrbatComponent } from './components/units-orbat/units-orbat.component';
import { UnitPageComponent } from './components/unit-page/unit-page.component';

const unitsPermissions = {
    except: Permissions.UNLOGGED,
    redirectTo: {
        UNLOGGED: loginRedirect,
        default: '/home'
    }
};

export const UNITS_ROUTES: Routes = [
    {
        path: '',
        component: UnitsPageComponent,
        children: [
            { path: '', redirectTo: 'orbat', pathMatch: 'full' },
            {
                path: 'orbat',
                component: UnitsOrbatComponent,
                data: { permissions: unitsPermissions, chartType: 'combat' },
                canActivate: [NgxPermissionsGuard]
            },
            {
                path: 'auxiliary',
                component: UnitsOrbatComponent,
                data: { permissions: unitsPermissions, chartType: 'auxiliary' },
                canActivate: [NgxPermissionsGuard]
            },
            {
                path: 'secondary',
                component: UnitsOrbatComponent,
                data: { permissions: unitsPermissions, chartType: 'secondary' },
                canActivate: [NgxPermissionsGuard]
            }
        ]
    },
    {
        path: ':id',
        component: UnitPageComponent,
        data: { permissions: unitsPermissions },
        canActivate: [NgxPermissionsGuard]
    }
];
