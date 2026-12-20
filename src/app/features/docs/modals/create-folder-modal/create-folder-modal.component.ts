import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogTitle, MatDialogContent, MatDialogActions } from '@angular/material/dialog';
import { CreateFolderRequest, DocumentPermissions } from '@app/features/docs/models/documents';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { AutofocusStopComponent } from '../../../../shared/components/elements/autofocus-stop/autofocus-stop.component';
import { CdkScrollable } from '@angular/cdk/scrolling';
import { TextInputComponent } from '../../../../shared/components/elements/text-input/text-input.component';
import { DropdownComponent } from '../../../../shared/components/elements/dropdown/dropdown.component';
import { MatAccordion } from '@angular/material/expansion';
import { DocsPermissionsComponent } from '../../components/docs-permissions/docs-permissions.component';
import { FlexFillerComponent } from '../../../../shared/components/elements/flex-filler/flex-filler.component';
import { ButtonComponent } from '../../../../shared/components/elements/button-pending/button.component';
import { DocsItemModalBase } from '../docs-item-modal-base';

@Component({
    selector: 'app-create-folder-modal',
    templateUrl: './create-folder-modal.component.html',
    styleUrls: ['./create-folder-modal.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [
        AutofocusStopComponent,
        MatDialogTitle,
        CdkScrollable,
        MatDialogContent,
        FormsModule,
        TextInputComponent,
        DropdownComponent,
        MatAccordion,
        DocsPermissionsComponent,
        MatDialogActions,
        FlexFillerComponent,
        ButtonComponent
    ]
})
export class CreateFolderModalComponent extends DocsItemModalBase {
    data = inject<FolderModalData>(MAT_DIALOG_DATA);
    validationMessages = {
        name: [{ type: 'required', message: 'Folder name is required' }]
    };
    parent: string;

    constructor() {
        super();
        this.parent = this.data.parent;
        this.inheritedPermissions = this.data.inheritedPermissions;
        if (this.data?.initialData) {
            this.initialData = this.data.initialData;
            this.model.name = this.initialData.name;
        }
    }

    protected override save(owner: string, permissions: DocumentPermissions): Observable<unknown> {
        const request: CreateFolderRequest = { parent: this.parent, name: this.model.name, owner, permissions };
        return this.initialData
            ? this.docsService.updateFolder(this.initialData.id, request)
            : this.docsService.createFolder(request);
    }
}

export class FolderModalData {
    parent: string;
    initialData?: InitialFolderData;
    inheritedPermissions?: DocumentPermissions;
}

export class InitialFolderData {
    id: string;
    name?: string;
    owner: string;
    permissions?: DocumentPermissions;
}
