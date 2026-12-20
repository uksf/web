import { Directive, OnInit, ViewChild, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { NgForm } from '@angular/forms';
import { BehaviorSubject, Observable } from 'rxjs';
import { first } from 'rxjs/operators';
import { DocumentPermission, DocumentPermissions } from '@app/features/docs/models/documents';
import { DocsService } from '../services/docs.service';
import { MessageModalComponent } from '@app/shared/modals/message-modal/message-modal.component';
import { IDropdownElement, mapFromElement } from '@app/shared/components/elements/dropdown-base/dropdown-base.component';
import { Unit } from '@app/features/units/models/units';
import { Rank } from '@app/shared/models/rank';
import { BasicAccount } from '@app/shared/models/account';
import { AccountService } from '@app/core/services/account.service';
import { MembersService } from '@app/shared/services/members.service';

export interface DocsPermissionFormModel {
    members: IDropdownElement[];
    units: IDropdownElement[];
    rank: IDropdownElement;
    inherit: boolean;
    expandToSubUnits: boolean;
}

export interface DocsItemFormModel {
    name: string;
    owner: IDropdownElement;
    viewerPermissions: DocsPermissionFormModel;
    collaboratorPermissions: DocsPermissionFormModel;
}

export interface DocsItemInitialData {
    id: string;
    name?: string;
    owner?: string;
    permissions?: DocumentPermissions;
}

function emptyPermissions(): DocsPermissionFormModel {
    return {
        members: [],
        units: [],
        rank: null,
        inherit: false,
        expandToSubUnits: true
    };
}

function mapPermission(permission: DocsPermissionFormModel): DocumentPermission {
    if (permission.inherit) {
        return { members: [], units: [], rank: '', expandToSubUnits: true };
    }
    return {
        members: permission.members.map((x) => mapFromElement(BasicAccount, x).id),
        units: permission.units.map((x) => mapFromElement(Unit, x).id),
        rank: mapFromElement(Rank, permission.rank)?.name || '',
        expandToSubUnits: permission.expandToSubUnits
    };
}

@Directive()
export abstract class DocsItemModalBase implements OnInit {
    protected docsService = inject(DocsService);
    private membersService = inject(MembersService);
    private dialog = inject(MatDialog);
    private accountService = inject(AccountService);

    @ViewChild(NgForm) form!: NgForm;
    model: DocsItemFormModel = {
        name: '',
        owner: null,
        viewerPermissions: emptyPermissions(),
        collaboratorPermissions: emptyPermissions()
    };
    pending = false;
    inheritedPermissions: DocumentPermissions;
    initialData: DocsItemInitialData = null;
    accounts = new BehaviorSubject<IDropdownElement[]>([]);

    protected abstract save(owner: string, permissions: DocumentPermissions): Observable<unknown>;

    ngOnInit(): void {
        this.membersService
            .getMembers()
            .pipe(first())
            .subscribe({
                next: (accounts: BasicAccount[]) => {
                    const elements = accounts.map(BasicAccount.mapToElement);
                    this.accounts.next(elements);
                    this.accounts.complete();

                    const ownerId = this.initialData ? this.initialData.owner : this.accountService.account?.id;
                    this.model.owner = elements.find((element) => element.value === ownerId) || null;
                }
            });
    }

    submit(): void {
        this.pending = true;
        const owner = mapFromElement(BasicAccount, this.model.owner).id;
        const permissions: DocumentPermissions = {
            viewers: mapPermission(this.model.viewerPermissions),
            collaborators: mapPermission(this.model.collaboratorPermissions)
        };

        this.save(owner, permissions)
            .pipe(first())
            .subscribe({
                next: () => {
                    this.pending = false;
                    this.dialog.closeAll();
                },
                error: (error) => {
                    this.pending = false;
                    this.dialog.open(MessageModalComponent, {
                        data: { message: error.error.error }
                    });
                }
            });
    }

    getAccountName(element: IDropdownElement): string {
        return mapFromElement(BasicAccount, element).displayName;
    }
}
