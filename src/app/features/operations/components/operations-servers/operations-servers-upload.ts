import { ElementRef } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { BehaviorSubject, Observable } from 'rxjs';
import { first } from 'rxjs/operators';
import { ConfirmationModalComponent } from '@app/shared/modals/confirmation-modal/confirmation-modal.component';
import { MessageModalComponent } from '@app/shared/modals/message-modal/message-modal.component';
import { ValidationReportModalComponent } from '@app/shared/modals/validation-report-modal/validation-report-modal.component';
import { IDropdownElement } from '@app/shared/components/elements/dropdown-base/dropdown-base.component';
import { Mission, MissionReport } from '../../models/game-server';
import { GameServersService } from '../../services/game-servers.service';

export interface ServerUploadHost {
    dialog: MatDialog;
    gameServersService: GameServersService;
    missions: BehaviorSubject<IDropdownElement[]>;
    uploadingFile: boolean;
    uploader: ElementRef;
    serversContainer: ElementRef;
    fileDragging: boolean;
    dropZoneHeight: number;
    dropZoneWidth: number;
    mapMissionElement: (mission: Mission) => IDropdownElement;
}

export function showMissionReport(host: ServerUploadHost, missionReports: MissionReport[]): void {
    const missionReport = missionReports.shift();
    let reportDialogClose: Observable<boolean>;
    if (missionReport.reports.length > 0) {
        reportDialogClose = host.dialog
            .open(ValidationReportModalComponent, {
                data: { title: `Mission file: ${missionReport.mission}`, messages: missionReport.reports }
            })
            .afterClosed();
    } else {
        reportDialogClose = host.dialog
            .open(MessageModalComponent, {
                data: { message: `Successfully uploaded '${missionReport.mission}'` }
            })
            .afterClosed();
    }
    reportDialogClose.pipe(first()).subscribe({
        next: () => {
            if (missionReports.length > 0) {
                showMissionReport(host, missionReports);
            }
        }
    });
}

export function uploadMissions(host: ServerUploadHost, files): void {
    if (files.length === 0) {
        return;
    }

    const formData = new FormData();
    for (const file of files) {
        formData.append(file.name, file);
    }

    host.uploadingFile = true;
    host.gameServersService
        .uploadMission(formData)
        .pipe(first())
        .subscribe({
            next: (response) => {
                host.missions.next(response.missions.map(host.mapMissionElement));
                host.uploadingFile = false;
                host.uploader.nativeElement.value = '';
                showMissionReport(host, response.missionReports);
            },
            error: (error) => {
                host.uploadingFile = false;
                host.uploader.nativeElement.value = '';
                showUploadError(host, error, 'Max size for all selected files is 50MB');
            }
        });
}

export function showUploadError(host: { dialog: MatDialog }, error, fallbackMessage = ''): void {
    let message = 'An error occurred';
    if (error.error && typeof error.error === 'string') {
        message = error.error;
    } else if (error.message) {
        message = error.message;
    } else if (fallbackMessage) {
        message = fallbackMessage;
    }
    host.dialog.open(MessageModalComponent, { data: { message } });
}

export function onMissionFileOver(host: ServerUploadHost): void {
    if (host.fileDragging) {
        return;
    }
    const rect: DOMRect = host.serversContainer.nativeElement.getBoundingClientRect();
    const viewportBottomPadding = 16;
    host.dropZoneHeight = Math.min(rect.height, window.innerHeight - rect.top - viewportBottomPadding);
    host.dropZoneWidth = rect.width;
    host.fileDragging = true;
}

export function onMissionFileLeave(host: ServerUploadHost): void {
    if (host.fileDragging) {
        resetMissionDropZone(host);
    }
}

export function onMissionFileDrop(host: ServerUploadHost, event): void {
    resetMissionDropZone(host);
    const files = event.files;
    const lastIndex = files.length - 1;
    const pboFiles = [];
    const invalidFiles = [];
    const regex = /(?:\.([^.]+))?$/;
    files.forEach((file, index) => {
        file.fileEntry.file((resolvedFile) => {
            const ext = regex.exec(file.relativePath)[1];
            if (ext === 'pbo') {
                pboFiles.push(resolvedFile);
            } else {
                invalidFiles.push(resolvedFile);
            }
            if (index === lastIndex) {
                finishMissionFileDrop(host, pboFiles, invalidFiles);
            }
        });
    });
}

export function finishMissionFileDrop(host: ServerUploadHost, pboFiles, invalidFiles): void {
    if (pboFiles.length === 0 && invalidFiles.length === 0) {
        return;
    }
    if (pboFiles.length === 0) {
        host.dialog.open(MessageModalComponent, { data: { message: 'None of those files are PBOs files' } });
        return;
    }
    if (invalidFiles.length === 0) {
        uploadMissions(host, pboFiles);
        return;
    }
    let message = `Some of those files are not PBOs. Would you like to continue uploading the following files:\n`;
    pboFiles.forEach((file) => {
        message += `\n${file.name}`;
    });
    host.dialog
        .open(ConfirmationModalComponent, { data: { message } })
        .afterClosed()
        .pipe(first())
        .subscribe({
            next: (result) => {
                if (result) {
                    uploadMissions(host, pboFiles);
                }
            }
        });
}

export function resetMissionDropZone(host: ServerUploadHost): void {
    host.fileDragging = false;
    host.dropZoneHeight = 0;
    host.dropZoneWidth = 0;
}
