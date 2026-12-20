import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ResponseUnitChartNode } from '@app/features/units/models/units';
import { TreeNode, PrimeTemplate } from 'primeng/api';
import { UnitsService } from '@app/features/command/services/units.service';
import { first } from 'rxjs/operators';
import { DefaultContentAreasComponent } from '../../../../shared/components/content-areas/default-content-areas/default-content-areas.component';
import { MainContentAreaComponent } from '../../../../shared/components/content-areas/main-content-area/main-content-area.component';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { OrganizationChartModule } from 'primeng/organizationchart';
import { OrbatUnitNodeComponent } from '../orbat-unit-node/orbat-unit-node.component';

type OrbatChartType = 'combat' | 'auxiliary' | 'secondary';

interface OrbatConfig {
    title: string;
    showMedicLinks: boolean;
    twoLineHeader: boolean;
}

const ORBAT_CONFIGS: Record<OrbatChartType, OrbatConfig> = {
    combat: { title: 'Organisation Chart', showMedicLinks: true, twoLineHeader: false },
    auxiliary: { title: 'Auxiliary Organisation Chart', showMedicLinks: false, twoLineHeader: true },
    secondary: { title: 'Secondary Organisation Chart', showMedicLinks: false, twoLineHeader: false }
};

@Component({
    selector: 'app-units-orbat',
    templateUrl: './units-orbat.component.html',
    styleUrls: ['../units-page/units-page.component.scss', './units-orbat.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [DefaultContentAreasComponent, MainContentAreaComponent, MatProgressSpinner, OrganizationChartModule, PrimeTemplate, OrbatUnitNodeComponent]
})
export class UnitsOrbatComponent {
    private unitsService = inject(UnitsService);
    private router = inject(Router);
    private route = inject(ActivatedRoute);

    readonly chartType: OrbatChartType = (this.route.snapshot.data['chartType'] as OrbatChartType) ?? 'combat';
    readonly config: OrbatConfig = ORBAT_CONFIGS[this.chartType];

    rootNodes: TreeNode[];
    selectedNode;

    constructor() {
        this.unitsService
            .getChart(this.chartType)
            .pipe(first())
            .subscribe({
                next: (rootNodeData: ResponseUnitChartNode) => {
                    const rootNode: TreeNode = this.mapToTreeNode(rootNodeData);
                    this.rootNodes = [rootNode];
                }
            });
    }

    onNodeSelect(event) {
        this.router.navigate(['/units', event.node.data.id]);
    }

    private mapToTreeNode(nodeData: ResponseUnitChartNode): TreeNode {
        return {
            label: nodeData.name,
            children: nodeData.children.map((childNode) => this.mapToTreeNode(childNode)),
            data: {
                id: nodeData.id,
                members: nodeData.members
            },
            type: 'unit',
            expanded: true
        };
    }
}
