import { Component, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { MatDialog, MAT_DIALOG_DATA, MatDialogTitle, MatDialogContent, MatDialogActions } from '@angular/material/dialog';
import { first } from 'rxjs/operators';
import { GameServersService } from '../../services/game-servers.service';
import { ServerMod } from '../../models/game-server';
import { CdkScrollable } from '@angular/cdk/scrolling';
import { FlexFillerComponent } from '../../../../shared/components/elements/flex-filler/flex-filler.component';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatTooltip } from '@angular/material/tooltip';
import { MatCheckbox } from '@angular/material/checkbox';
import { FormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';

@Component({
    selector: 'app-edit-server-mods-modal',
    templateUrl: './edit-server-mods-modal.component.html',
    styleUrls: ['./edit-server-mods-modal.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [MatDialogTitle, CdkScrollable, MatDialogContent, FlexFillerComponent, MatProgressSpinner, MatTooltip, MatCheckbox, FormsModule, MatDialogActions, MatButton]
})
export class EditServerModsModalComponent implements OnInit {
    private gameServersService = inject(GameServersService);
    private dialog = inject(MatDialog);
    data = inject<EditServerModsData>(MAT_DIALOG_DATA);

    server;
    before: string;
    availableMods;

    constructor() {
        const data = this.data;

        this.server = data.server;
    }

    get changes() {
        return JSON.stringify(this.availableMods) !== this.before;
    }

    ngOnInit() {
        this.getAvailableMods();
    }

    getAvailableMods() {
        this.gameServersService
            .getServerMods(this.server.id)
            .pipe(first())
            .subscribe({
                next: (response) => {
                    this.populateServerMods(response);
                    this.before = JSON.stringify(this.availableMods);
                }
            });
    }

    populateServerMods(mods) {
        mods.forEach((mod) => {
            mod.selected = !!this.server.mods.find((x) => x.path === mod.path);
            mod.serverMod = !!this.server.serverMods.find((x) => x.path === mod.path);
        });
        this.availableMods = mods;
    }

    duplicateSelected(mod): boolean {
        return this.availableMods.findIndex((x) => x !== mod && x.name === mod.name && (x.selected || x.serverMod)) !== -1;
    }

    submit() {
        const mods = [];
        const serverMods = [];
        this.availableMods.forEach((mod) => {
            if (mod.selected) {
                mods.push(mod);
            } else if (mod.serverMod) {
                serverMods.push(mod);
            }
        });
        this.server.mods = mods;
        this.server.serverMods = serverMods;

        this.gameServersService
            .updateServerMods(this.server.id, this.server)
            .pipe(first())
            .subscribe({
                next: () => {
                    this.dialog.closeAll();
                }
            });
    }

    reset() {
        this.gameServersService
            .resetServerMods(this.server.id)
            .pipe(first())
            .subscribe({
                next: ({ availableMods, mods, serverMods }) => {
                    this.server.mods = mods;
                    this.server.serverMods = serverMods;
                    this.populateServerMods(availableMods);
                }
            });
    }
}

interface EditServerModsData {
    server: { id: string; mods: ServerMod[]; serverMods: ServerMod[] };
}
