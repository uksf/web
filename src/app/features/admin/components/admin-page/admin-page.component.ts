import { Component, ChangeDetectionStrategy } from '@angular/core';
import { MatTabNav, MatTabLink, MatTabNavPanel } from '@angular/material/tabs';
import { RouterLinkActive, RouterLink, RouterOutlet } from '@angular/router';

@Component({
    selector: 'app-admin-page',
    templateUrl: './admin-page.component.html',
    styleUrls: ['./admin-page.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [MatTabNav, MatTabLink, RouterLinkActive, RouterLink, MatTabNavPanel, RouterOutlet]
})
export class AdminPageComponent {
    tabLinks = [
        { label: 'Audit', link: 'audit' },
        { label: 'Errors', link: 'errors' },
        { label: 'Logs', link: 'logs' },
        { label: 'Discord', link: 'discord' },
        { label: 'Tools', link: 'tools' },
        { label: 'Variables', link: 'variables' },
        { label: 'Servers', link: 'servers' },
        { label: 'Lifecycle', link: 'lifecycle' },
        { label: 'Resources', link: 'resources' },
        { label: 'Backups', link: 'backups' },
        { label: 'Channels', link: 'channels' }
    ];

    constructor() {}

    trackByLink(index: number, item: { link: string }): string {
        return item.link;
    }
}
