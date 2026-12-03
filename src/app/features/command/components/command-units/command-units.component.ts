import { Component, OnInit, ViewChild, inject, ChangeDetectionStrategy } from '@angular/core';
import { first } from 'rxjs/operators';
import { MatDialog } from '@angular/material/dialog';
import { AddUnitModalComponent } from '@app/features/command/modals/add-unit-modal/add-unit-modal.component';
import { ITreeOptions, KEYS, TREE_ACTIONS, TreeNode, TreeComponent } from '@ali-hm/angular-tree-component';
import { Permissions } from '@app/core/services/permissions';
import { PermissionsService } from '@app/core/services/permissions.service';
import { RequestUnitUpdateOrder, RequestUnitUpdateParent, Unit, UnitTreeDataSet } from '@app/features/units/models/units';
import { UnitsService } from '../../services/units.service';
import { DefaultContentAreasComponent } from '../../../../shared/components/content-areas/default-content-areas/default-content-areas.component';
import { MainContentAreaComponent } from '../../../../shared/components/content-areas/main-content-area/main-content-area.component';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatButton } from '@angular/material/button';
import { MatCard } from '@angular/material/card';

@Component({
    selector: 'app-command-units',
    templateUrl: './command-units.component.html',
    styleUrls: ['../command-page/command-page.component.scss', './command-units.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [DefaultContentAreasComponent, MainContentAreaComponent, MatProgressSpinner, MatButton, MatCard, TreeComponent]
})
export class CommandUnitsComponent implements OnInit {
    private unitsService = inject(UnitsService);
    private dialog = inject(MatDialog);
    private permissions = inject(PermissionsService);

    @ViewChild('combatUnitsTree') combatUnitsTree: TreeNode;
    @ViewChild('auxiliaryUnitsTree') auxiliaryUnitsTree: TreeNode;
    @ViewChild('secondaryUnitsTree') secondaryUnitsTree: TreeNode;
    options: ITreeOptions = {
        actionMapping: {
            mouse: {
                click: null,
                dblClick: TREE_ACTIONS.TOGGLE_EXPANDED
            },
            keys: {
                [KEYS.SPACE]: null,
                [KEYS.ENTER]: null
            }
        }
    };
    updatingOrder = false;
    combat: Unit[];
    auxiliary: Unit[];
    secondary: Unit[];

    constructor() {
        const permissions = this.permissions;

        if (permissions.hasPermission(Permissions.ADMIN)) {
            this.options = {
                allowDrag: (node: TreeNode) => !this.updatingOrder && node.parent && !node.parent.data.virtual,
                allowDrop: true,
                actionMapping: {
                    mouse: {
                        dblClick: TREE_ACTIONS.TOGGLE_EXPANDED
                    }
                }
            };
        }
    }

    ngOnInit() {
        this.getUnits();
    }

    resetTree() {
        this.updatingOrder = false;
        this.combatUnitsTree.treeModel.expandAll();
        this.auxiliaryUnitsTree.treeModel.expandAll();
        this.secondaryUnitsTree.treeModel.expandAll();
        if (this.combatUnitsTree.treeModel.getFocusedNode()) {
            this.combatUnitsTree.treeModel.getFocusedNode().toggleActivated();
            this.combatUnitsTree.treeModel.getFocusedNode().blur();
        }
        if (this.auxiliaryUnitsTree.treeModel.getFocusedNode()) {
            this.auxiliaryUnitsTree.treeModel.getFocusedNode().toggleActivated();
            this.auxiliaryUnitsTree.treeModel.getFocusedNode().blur();
        }
        if (this.secondaryUnitsTree.treeModel.getFocusedNode()) {
            this.secondaryUnitsTree.treeModel.getFocusedNode().toggleActivated();
            this.secondaryUnitsTree.treeModel.getFocusedNode().blur();
        }
    }

    getUnits() {
        this.unitsService
            .getUnitTree()
            .pipe(first())
            .subscribe({
                next: (response: UnitTreeDataSet) => {
                    this.combat = response.combatNodes;
                    this.auxiliary = response.auxiliaryNodes;
                    this.secondary = response.secondaryNodes;
                    setTimeout(() => {
                        this.resetTree();
                    }, 100);
                }
            });
    }

    addUnit() {
        this.dialog
            .open(AddUnitModalComponent, {})
            .afterClosed()
            .pipe(first())
            .subscribe({
                next: (_) => {
                    this.getUnits();
                }
            });
    }

    editUnit(event) {
        this.unitsService
            .getUnit(event.node.id)
            .pipe(first())
            .subscribe({
                next: (unit) => {
                    this.dialog
                        .open(AddUnitModalComponent, {
                            data: {
                                unit: unit
                            }
                        })
                        .afterClosed()
                        .pipe(first())
                        .subscribe({
                            next: (_) => {
                                this.getUnits();
                            }
                        });
                }
            });
    }

    onMove(event) {
        this.updatingOrder = true;
        if (event.from.parent.id !== event.to.parent.id) {
            const body: RequestUnitUpdateParent = {
                index: event.to.index,
                parentId: event.to.parent.id
            };
            this.unitsService
                .updateParent(event.node.id, body)
                .pipe(first())
                .subscribe({
                    next: (_) => {
                        this.getUnits();
                    }
                });
        } else {
            const body: RequestUnitUpdateOrder = {
                index: event.to.index
            };
            this.unitsService
                .updateOrder(event.node.id, body)
                .pipe(first())
                .subscribe({
                    next: (_) => {
                        this.getUnits();
                    }
                });
        }
    }
}
