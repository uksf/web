import { Component, ElementRef, OnDestroy, OnInit, ViewChild, inject, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { CdkDragDrop, CdkDropList, CdkDrag, CdkDragHandle } from '@angular/cdk/drag-drop';
import { BehaviorSubject } from 'rxjs';
import { first, takeUntil } from 'rxjs/operators';
import { ServersHubService } from '../../services/servers-hub.service';
import { Permissions } from '@app/core/services/permissions';
import { PermissionsService } from '@app/core/services/permissions.service';
import { IDropdownElement } from '@app/shared/components/elements/dropdown-base/dropdown-base.component';
import { GameServer, Mission, MissionReport } from '../../models/game-server';
import {
    applyUptimes,
    displayMission,
    formatMission,
    isServerKillAllowed,
    isServerStopping,
    mapMission as toMission,
    mapMissionElement as toMissionElement,
    missionMatchesExact,
    missionMatchesFilter,
    missionName as missionLabel,
    missionTooltip,
    serverStatusLabel
} from './operations-servers.helpers';
import { GameServersService } from '../../services/game-servers.service';
import { killAllAfterConfirmation } from './operations-servers.kill-all';
import {
    finishMissionFileDrop,
    onMissionFileDrop,
    onMissionFileLeave,
    onMissionFileOver,
    resetMissionDropZone,
    showMissionReport as openMissionReport,
    showUploadError,
    uploadMissions
} from './operations-servers-upload';
import { editServerMods as openServerMods, killServer, launchServer, runKillServer, runStopServer, stopServer } from './operations-servers-controls';
import { addServerDialog, deleteServerDialog, editServerDialog, moveServer, openLogDeepLink, openServerLogDialog } from './operations-servers-catalog';
import { bindServersHub } from './operations-servers-session';
import { DestroyableComponent } from '@app/shared/components';
import { DefaultContentAreasComponent } from '../../../../shared/components/content-areas/default-content-areas/default-content-areas.component';
import { MainContentAreaComponent } from '../../../../shared/components/content-areas/main-content-area/main-content-area.component';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { FileDropComponent } from '../../../../shared/components/elements/file-drop/file-drop.component';
import { NgClass, AsyncPipe } from '@angular/common';
import { NgxPermissionsModule } from 'ngx-permissions';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { FlexFillerComponent } from '../../../../shared/components/elements/flex-filler/flex-filler.component';
import { MatTooltip } from '@angular/material/tooltip';
import { MatCard } from '@angular/material/card';
import { DropdownComponent } from '../../../../shared/components/elements/dropdown/dropdown.component';
import { FormsModule } from '@angular/forms';
import { DisplayName } from '../../../../shared/pipes/displayName.pipe';

@Component({
    selector: 'app-operations-servers',
    templateUrl: './operations-servers.component.html',
    styleUrls: ['../operations-page/operations-page.component.scss', './operations-servers.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [
        DefaultContentAreasComponent,
        MainContentAreaComponent,
        MatProgressSpinner,
        FileDropComponent,
        NgClass,
        NgxPermissionsModule,
        MatButton,
        MatIcon,
        FlexFillerComponent,
        MatTooltip,
        CdkDropList,
        CdkDrag,
        MatCard,
        CdkDragHandle,
        DropdownComponent,
        FormsModule,
        AsyncPipe,
        DisplayName
    ]
})
export class OperationsServersComponent extends DestroyableComponent implements OnInit, OnDestroy {
    gameServersService = inject(GameServersService);
    dialog = inject(MatDialog);
    private route = inject(ActivatedRoute);
    private serversHub = inject(ServersHubService);
    private permissions = inject(PermissionsService);

    @ViewChild('uploader') uploader: ElementRef;
    @ViewChild('serversContainer') serversContainer: ElementRef;
    missions: BehaviorSubject<IDropdownElement[]> = new BehaviorSubject<IDropdownElement[]>([]);
    admin: boolean;
    servers: GameServer[];
    disabled = false;
    updatingOrder = false;
    uploadingFile: boolean;
    progress: number;
    message: string;
    instanceCount: number;
    pendingActions = new Set<string>();
    fileDragging;
    dropZoneHeight = 0;
    dropZoneWidth = 0;
    private uptimeInterval: number;
    private unbindServers = () => {};

    ngOnInit() {
        this.admin = this.permissions.hasPermission(Permissions.ADMIN);
        this.unbindServers = bindServersHub(this, this.serversHub);
        this.serversHub.reconnected$.pipe(takeUntil(this.destroy$)).subscribe({
            next: () => {
                this.getServers();
                this.getDisabledState();
            }
        });
        this.getServers();
        this.getDisabledState();
        this.uptimeInterval = window.setInterval(() => this.tickUptimes(), 1000);
    }

    override ngOnDestroy() {
        super.ngOnDestroy();
        if (this.uptimeInterval) {
            clearInterval(this.uptimeInterval);
        }
        this.unbindServers();
    }

    getServers() {
        this.gameServersService
            .getServers()
            .pipe(first())
            .subscribe({
                next: (response) => {
                    this.servers = response.servers;
                    this.instanceCount = response.instanceCount;
                    this.missions.next(response.missions.map(this.mapMissionElement));
                    this.tickUptimes();
                    this.updateServerStatusTexts();
                    this.checkDeepLink();
                }
            });
    }

    tickUptimes() {
        if (!this.servers) return;

        if (applyUptimes(this.servers, Date.now())) {
            this.updateServerStatusTexts();
        }
    }

    updateServerStatusTexts() {
        if (this.servers) {
            this.servers.forEach((server) => {
                server.statusText = this.getServerStatus(server);
            });
        }
    }

    getServerStatus(server: GameServer): string {
        return serverStatusLabel(server);
    }

    isStopping(server: GameServer): boolean {
        return isServerStopping(server);
    }

    isKillAllowed(server: GameServer): boolean {
        return isServerKillAllowed(server);
    }

    isPending(serverId: string): boolean {
        return this.pendingActions.has(serverId);
    }

    getDisabledState() {
        this.gameServersService
            .getDisabledState()
            .pipe(first())
            .subscribe({
                next: (state) => {
                    this.disabled = state;
                }
            });
    }

    openServerLog(server: GameServer, scrollToLine?: number): void {
        openServerLogDialog(this, server, scrollToLine);
    }

    private checkDeepLink(): void {
        openLogDeepLink(this, this.route.snapshot.queryParams);
    }

    get isDisabled() {
        return this.disabled && !this.admin;
    }

    addServer() {
        addServerDialog(this);
    }

    toggleDisabledState() {
        this.gameServersService.toggleDisabledState(this.disabled).pipe(first()).subscribe();
    }

    editServer(event: Event, server: GameServer) {
        editServerDialog(this, event, server);
    }

    deleteServer(event: Event, server: GameServer) {
        deleteServerDialog(this, event, server);
    }

    onMove(event: CdkDragDrop<string[]>) {
        moveServer(this, event);
    }

    showMissionReport(missionReports: MissionReport[]) {
        openMissionReport(this, missionReports);
    }
    upload(files) {
        uploadMissions(this, files);
    }
    showError(error, fallbackMessage = '') {
        showUploadError(this, error, fallbackMessage);
    }
    stop(server: GameServer) {
        stopServer(this, server);
    }
    launch(server: GameServer) {
        launchServer(this, server);
    }
    kill(server: GameServer) {
        killServer(this, server);
    }
    runStop(server: GameServer) {
        runStopServer(this, server);
    }
    runKill(server: GameServer, confirmDataLoss: boolean) {
        runKillServer(this, server, confirmDataLoss, server.serverProcess ? { ...server.serverProcess } : null);
    }
    editServerMods(event: Event, server: GameServer) {
        openServerMods(this, event, server);
    }
    onFileOver() {
        onMissionFileOver(this);
    }
    onFileLeave() {
        onMissionFileLeave(this);
    }
    onFileDrop(event) {
        onMissionFileDrop(this, event);
    }
    fileDropFinished(pboFiles, invalidFiles) {
        finishMissionFileDrop(this, pboFiles, invalidFiles);
    }
    uploadFromDrop(files) {
        uploadMissions(this, files);
    }
    resetDropZone() {
        resetMissionDropZone(this);
    }
    killAll() {
        killAllAfterConfirmation(this.gameServersService, this.dialog, this.servers, (error) => this.showError(error));
    }
    displayWithMission = (element: IDropdownElement): string => displayMission(element);
    missionFilter = (element: IDropdownElement, filter: string): boolean => missionMatchesFilter(element, filter);
    missionMatcher = (element: IDropdownElement, match: string): boolean => missionMatchesExact(element, match);
    mapMission(dropdownElement: IDropdownElement): Mission {
        return toMission(dropdownElement);
    }
    mapMissionElement(mission: Mission): IDropdownElement {
        return toMissionElement(mission);
    }
    missionFormatter(missionNameText: string, missionMap: string): string {
        return formatMission(missionNameText, missionMap);
    }
    getMissionName(element: IDropdownElement): string {
        return missionLabel(element);
    }
    trackByServerId(index: number, server: GameServer): string {
        return server.id;
    }
    getMissionTooltip = (element: IDropdownElement): string => missionTooltip(element);

    isSchedulerLaunch(server: GameServer): boolean {
        return server.launchedBy === 'Scheduler';
    }
}
