import { Component, Input, inject, ChangeDetectionStrategy } from '@angular/core';
import { Account } from '@app/shared/models/account';
import { expansionAnimations } from '@app/shared/services/animations.service';
import { MatDialog } from '@angular/material/dialog';
import { RequestRankModalComponent } from '@app/features/command/modals/request-rank-modal/request-rank-modal.component';
import { RequestRoleModalComponent } from '@app/features/command/modals/request-role-modal/request-role-modal.component';
import { RequestTransferModalComponent } from '@app/features/command/modals/request-transfer-modal/request-transfer-modal.component';
import { RequestMedicAttachmentModalComponent } from '@app/features/command/modals/request-medic-attachment-modal/request-medic-attachment-modal.component';
import { RequestModalData } from '@app/shared/models/shared';
import { EditMemberTrainingModalData } from '@app/features/command/models/training';
import { MembersService } from '@app/shared/services/members.service';
import { EditMemberTrainingModalComponent } from '@app/features/command/modals/edit-member-training-modal/edit-member-training-modal.component';
import { UnitBranch } from '@app/features/units/models/units';
import { first } from 'rxjs/operators';
import { MatCard } from '@angular/material/card';
import { SpotlightDirective } from '../../../../../shared/directives/spotlight.directive';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { MatCheckbox } from '@angular/material/checkbox';
import { FormsModule } from '@angular/forms';

@Component({
    selector: 'app-command-member-card',
    templateUrl: './command-member-card.component.html',
    styleUrls: ['./command-member-card.component.scss'],
    animations: [expansionAnimations.indicatorRotate, expansionAnimations.bodyExpansion],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [MatCard, SpotlightDirective, MatIcon, MatTooltip, MatCheckbox, FormsModule]
})
export class CommandMemberCardComponent {
    private dialog = inject(MatDialog);
    private membersService = inject(MembersService);

    @Input('member') member: Account;
    expanded: boolean = false;
    qualificationsPending: boolean = false;

    editRank() {
        const data: RequestModalData = {
            ids: [this.member.id]
        };
        this.dialog.open(RequestRankModalComponent, {
            data: data
        });
    }

    editRole() {
        const data: RequestModalData = {
            ids: [this.member.id]
        };
        this.dialog.open(RequestRoleModalComponent, {
            data: data
        });
    }

    editUnit() {
        const data: RequestModalData = {
            ids: [this.member.id],
            allowedBranches: [UnitBranch.COMBAT, UnitBranch.AUXILIARY, UnitBranch.SECONDARY]
        };
        this.dialog.open(RequestTransferModalComponent, {
            data: data
        });
    }

    get isSfmMember(): boolean {
        return (this.member.unitObjects ?? []).some((u) => u.shortname === 'SFM');
    }

    editMedicAttachment() {
        const data: RequestModalData = { ids: [this.member.id] };
        this.dialog.open(RequestMedicAttachmentModalComponent, { data });
    }

    updateQualifications() {
        this.qualificationsPending = true;
        this.membersService
            .updateQualifications(this.member.id, this.member.qualifications)
            .pipe(first())
            .subscribe({
                next: () => {
                    this.qualificationsPending = false;
                },
                error: () => {
                    this.qualificationsPending = false;
                }
            });
    }

    editTraining() {
        const data: EditMemberTrainingModalData = {
            accountId: this.member.id,
            name: `${this.member.lastname}.${this.member.firstname[0]}`,
            trainings: this.member.trainings
        };
        this.dialog.open(EditMemberTrainingModalComponent, {
            data: data
        });
    }

    toggle(event) {
        this.expanded = !this.expanded;

        event.stopPropagation();
    }

    get toggleState(): string {
        return this.expanded ? 'expanded' : 'collapsed';
    }

    trackByUnitId(index: number, unit: { id: string }): string {
        return unit.id;
    }

    trackByName(index: number, item: { name: string }): string {
        return item.name;
    }

    get displayName(): string {
        return `${this.member.lastname}.${this.member.firstname[0]}`;
    }
}
