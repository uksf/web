import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef, MatDialogTitle, MatDialogContent, MatDialogActions } from '@angular/material/dialog';
import { CdkScrollable } from '@angular/cdk/scrolling';
import { FlexFillerComponent } from '../../../shared/components/elements/flex-filler/flex-filler.component';
import { NgClass } from '@angular/common';
import { MatTooltip } from '@angular/material/tooltip';
import { MatCheckbox } from '@angular/material/checkbox';
import { FormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { WorkshopModPbo } from '../models/workshop-mod';

export type WorkshopModSelectionState = 'existing' | 'new' | 'removed' | 'locked' | 'unlocked';

export interface WorkshopModSelectionRow {
    name: string;
    selected: boolean;
    state: WorkshopModSelectionState;
    disabled: boolean;
    conflict: boolean;
    folder?: string;
}

export interface WorkshopModInterventionModalData {
    installedPbos: string[] | null | undefined;
    availablePbos: string[] | null | undefined;
    availablePboFolders?: WorkshopModPbo[] | null;
    installedExtensions: string[] | null | undefined;
    availableExtensions: string[] | null | undefined;
    lockedPbos?: string[] | null;
    lockedExtensions?: string[] | null;
    conflictPbos?: string[] | null;
}

export interface WorkshopModInterventionResult {
    selectedPbos: string[];
    selectedExtensions: string[];
}

@Component({
    selector: 'app-workshop-mod-intervention-modal',
    templateUrl: './workshop-mod-intervention-modal.component.html',
    styleUrls: ['./workshop-mod-intervention-modal.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [MatDialogTitle, CdkScrollable, MatDialogContent, FlexFillerComponent, NgClass, MatTooltip, MatCheckbox, FormsModule, MatDialogActions, MatButton]
})
export class WorkshopModInterventionModalComponent {
    dialogRef = inject<MatDialogRef<WorkshopModInterventionModalComponent>>(MatDialogRef);
    data = inject<WorkshopModInterventionModalData>(MAT_DIALOG_DATA);

    pboSelection: WorkshopModSelectionRow[] = [];
    extensionSelection: WorkshopModSelectionRow[] = [];
    onExtensionStep = false;

    constructor() {
        this.pboSelection = buildSelection(this.data.installedPbos, this.data.availablePbos, this.data.lockedPbos, this.data.conflictPbos);
        applyFolders(this.pboSelection, this.data.availablePboFolders);
        this.extensionSelection = buildSelection(this.data.installedExtensions, this.data.availableExtensions, this.data.lockedExtensions, []);
        this.onExtensionStep = this.pboSelection.length === 0;
    }

    get hasExtensionStep(): boolean {
        return this.extensionSelection.length > 0;
    }

    get title(): string {
        return this.onExtensionStep ? 'Select extensions to install' : 'Select PBOs to install';
    }

    get rows(): WorkshopModSelectionRow[] {
        return this.onExtensionStep ? this.extensionSelection : this.pboSelection;
    }

    get isLastStep(): boolean {
        return this.onExtensionStep || !this.hasExtensionStep;
    }

    get valid(): boolean {
        return this.pboSelection.some((x) => x.selected) || this.extensionSelection.some((x) => x.selected);
    }

    getTooltip(row: WorkshopModSelectionRow): string {
        return row.conflict ? 'PBO is already installed by another mod. Select to overwrite' : '';
    }

    folderLabel(row: WorkshopModSelectionRow): string {
        return row.folder || 'mod root';
    }

    getFolderTooltip(row: WorkshopModSelectionRow): string {
        return `Not in the mod's addons folder. Found in ${this.folderLabel(row)}`;
    }

    unlock(row: WorkshopModSelectionRow): void {
        row.state = 'unlocked';
        row.disabled = false;
    }

    selectAll(): void {
        this.rows.filter((x) => !x.disabled).forEach((x) => (x.selected = true));
    }

    next(): void {
        this.onExtensionStep = true;
    }

    back(): void {
        this.onExtensionStep = false;
    }

    submit(): void {
        const result: WorkshopModInterventionResult = {
            selectedPbos: selectedNames(this.pboSelection),
            selectedExtensions: selectedNames(this.extensionSelection)
        };
        this.dialogRef.close(result);
    }
}

function buildSelection(
    installedNames: string[] | null | undefined,
    availableNames: string[] | null | undefined,
    lockedNames: string[] | null | undefined,
    conflictNames: string[] | null | undefined
): WorkshopModSelectionRow[] {
    const installed = fileNameSet(installedNames);
    const available = fileNameSet(availableNames);
    const locked = fileNameSet(lockedNames);
    const conflicts = new Set(conflictNames ?? []);

    const rows: WorkshopModSelectionRow[] = [];
    for (const name of new Set(availableNames ?? [])) {
        const existing = installed.has(name.toLowerCase());
        const isLocked = !existing && locked.has(name.toLowerCase());
        const state: WorkshopModSelectionState = existing ? 'existing' : isLocked ? 'locked' : 'new';
        rows.push({ name, selected: existing, state, disabled: isLocked, conflict: conflicts.has(name) });
    }
    for (const name of new Set(installedNames ?? [])) {
        if (!available.has(name.toLowerCase())) {
            rows.push({ name, selected: false, state: 'removed', disabled: true, conflict: false });
        }
    }

    return rows.sort((a, b) => a.name.localeCompare(b.name));
}

function applyFolders(rows: WorkshopModSelectionRow[], folders: WorkshopModPbo[] | null | undefined): void {
    const folderByName = new Map((folders ?? []).map((x) => [x.name, x.folder]));
    rows.filter((row) => folderByName.has(row.name)).forEach((row) => (row.folder = folderByName.get(row.name)));
}

function fileNameSet(names: string[] | null | undefined): Set<string> {
    return new Set((names ?? []).map((x) => x.toLowerCase()));
}

function selectedNames(rows: WorkshopModSelectionRow[]): string[] {
    return rows.filter((x) => x.selected).map((x) => x.name);
}
