import { ElementRef } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { first } from 'rxjs/operators';
import { UksfError } from '@app/shared/models/response';
import { MissionsService } from '../../services/missions.service';
import { showMissionError, showMissionReports } from '../../utils/mission-upload-dialogs';

export interface MissionUploadHost {
    uploading: boolean;
    missionsService: MissionsService;
    serversHub: { connectionId?: string };
    uploader?: ElementRef;
    dialog: MatDialog;
    loadMissions: () => void;
    fileDragging: boolean;
    missionsContainer: ElementRef;
    dropZoneHeight: number;
    dropZoneWidth: number;
}

export function uploadMissionFiles(host: MissionUploadHost, files: FileList | File[]): void {
    if (files.length === 0) {
        return;
    }
    const formData = new FormData();
    for (const file of Array.from(files)) {
        formData.append(file.name, file, file.name);
    }
    host.uploading = true;
    host.missionsService
        .uploadMission(formData, host.serversHub.connectionId ?? '')
        .pipe(first())
        .subscribe({
            next: (response) => {
                host.uploading = false;
                if (host.uploader) {
                    host.uploader.nativeElement.value = '';
                }
                if (response.missionReports?.length > 0) {
                    showMissionReports(host.dialog, [...response.missionReports]);
                }
                host.loadMissions();
            },
            error: (error: UksfError) => {
                host.uploading = false;
                if (host.uploader) {
                    host.uploader.nativeElement.value = '';
                }
                showMissionError(host.dialog, error, 'Max size for all selected files is 50MB');
            }
        });
}

export function showMissionDropZone(host: MissionUploadHost): void {
    if (host.fileDragging) {
        return;
    }
    const rect = host.missionsContainer.nativeElement.getBoundingClientRect();
    host.dropZoneHeight = Math.min(rect.height, window.innerHeight - rect.top - 16);
    host.dropZoneWidth = rect.width;
    host.fileDragging = true;
}
