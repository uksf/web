import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatIcon } from '@angular/material/icon';
import { MatButton, MatIconButton } from '@angular/material/button';
import { NgxPermissionsModule } from 'ngx-permissions';
import { forkJoin } from 'rxjs';
import { first } from 'rxjs/operators';
import { DefaultContentAreasComponent } from '@app/shared/components/content-areas/default-content-areas/default-content-areas.component';
import { FullContentAreaComponent } from '@app/shared/components/content-areas/full-content-area/full-content-area.component';
import { capitaliseMapName, mapTokenFromMission } from '../../utils/map-colour';
import { Campaign, CampaignMissionDto, CampaignStatus } from '../../models/campaign';
import { CampaignsService } from '../../services/campaigns.service';

@Component({
    selector: 'app-operations-campaigns',
    templateUrl: './operations-campaigns.component.html',
    styleUrls: ['./operations-campaigns.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [DefaultContentAreasComponent, FullContentAreaComponent, RouterLink, MatIcon, MatButton, MatIconButton, NgxPermissionsModule]
})
export class OperationsCampaignsComponent {
    private campaignsService = inject(CampaignsService);
    private router = inject(Router);

    readonly CampaignStatus = CampaignStatus;

    campaigns: Campaign[] = [];
    sections: { title: string; items: Campaign[]; muted: boolean }[] = [];
    private theatreTokens = new Map<string, string[]>();

    constructor() {
        this.load();
    }

    load() {
        this.campaignsService
            .getCampaigns()
            .pipe(first())
            .subscribe({
                next: (campaigns) => {
                    this.campaigns = campaigns;
                    this.sections = [
                        { title: 'Current', items: byStart(campaigns, CampaignStatus.Current, 1), muted: false },
                        { title: 'Upcoming', items: byStart(campaigns, CampaignStatus.Upcoming, 1), muted: false },
                        { title: 'Past', items: byStart(campaigns, CampaignStatus.Past, -1), muted: true }
                    ].filter((s) => s.items.length > 0);
                    this.loadTheatres(campaigns);
                }
            });
    }

    private loadTheatres(campaigns: Campaign[]) {
        if (campaigns.length === 0) {
            this.theatreTokens = new Map();
            return;
        }
        forkJoin(campaigns.map((campaign) => this.campaignsService.getCampaignMissions(campaign.id).pipe(first()))).subscribe({
            next: (lists) => this.buildTheatres(campaigns, lists)
        });
    }

    private buildTheatres(campaigns: Campaign[], lists: CampaignMissionDto[][]) {
        const tokens = new Map<string, string[]>();
        campaigns.forEach((campaign, index) => {
            for (const dto of lists[index]) {
                const token = mapTokenFromMission(dto.mission.missionName);
                if (!token) {
                    continue;
                }
                const list = tokens.get(campaign.id) ?? [];
                if (!list.includes(token)) {
                    list.push(token);
                }
                tokens.set(campaign.id, list);
            }
        });
        this.theatreTokens = tokens;
    }

    theatre(campaign: Campaign): string {
        return (this.theatreTokens.get(campaign.id) ?? []).map(capitaliseMapName).join(' · ');
    }

    createCampaign() {
        this.router.navigate(['/operations/campaigns/new']);
    }
}

function byStart(campaigns: Campaign[], status: CampaignStatus, direction: 1 | -1): Campaign[] {
    const startOf = (campaign: Campaign) => (campaign.start ? Date.parse(campaign.start) * direction : Number.MAX_VALUE);
    return campaigns.filter((c) => c.status === status).sort((a, b) => startOf(a) - startOf(b));
}
