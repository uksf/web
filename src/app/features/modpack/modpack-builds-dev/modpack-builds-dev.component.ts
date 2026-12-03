import { Component, OnDestroy, OnInit, ViewChild, inject, ChangeDetectionStrategy } from '@angular/core';
import { MarkdownComponent } from 'ngx-markdown';
import { parseMarkdownSync } from '../markdown-utils';
import { ActivatedRoute, Router } from '@angular/router';
import { Permissions } from '@app/core/services/permissions';
import { PermissionsService } from '@app/core/services/permissions.service';
import { ThemeEmitterComponent } from '@app/shared/components/elements/theme-emitter/theme-emitter.component';
import { ModpackBuildResult } from '../models/modpack-build-result';
import { ModpackBuildService } from '../modpackBuild.service';
import { ModpackBuildProcessService } from '../modpackBuildProcess.service';
import { hasSteps, hasWarning, ModpackBuildSummary } from '../models/modpack-build-summary';
import { DefaultContentAreasComponent } from '../../../shared/components/content-areas/default-content-areas/default-content-areas.component';
import { ThemeEmitterComponent as ThemeEmitterComponent_1 } from '../../../shared/components/elements/theme-emitter/theme-emitter.component';
import { FullContentAreaComponent } from '../../../shared/components/content-areas/full-content-area/full-content-area.component';
import { NgxPermissionsModule } from 'ngx-permissions';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { NgClass, NgStyle, DatePipe } from '@angular/common';
import { FlexFillerComponent } from '../../../shared/components/elements/flex-filler/flex-filler.component';
import { ModpackBuildsStepsComponent } from '../modpack-builds-steps/modpack-builds-steps.component';

@Component({
    selector: 'app-modpack-builds-dev',
    templateUrl: './modpack-builds-dev.component.html',
    styleUrls: ['../modpack-page/modpack-page.component.scss', './modpack-builds-dev.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [
        DefaultContentAreasComponent,
        ThemeEmitterComponent_1,
        FullContentAreaComponent,
        NgxPermissionsModule,
        MatButton,
        MatIconButton,
        MatIcon,
        NgClass,
        NgStyle,
        FlexFillerComponent,
        MarkdownComponent,
        ModpackBuildsStepsComponent,
        DatePipe
    ]
})
export class ModpackBuildsDevComponent implements OnInit, OnDestroy {
    private modpackBuildService = inject(ModpackBuildService);
    private modpackBuildProcessService = inject(ModpackBuildProcessService);
    private route = inject(ActivatedRoute);
    private router = inject(Router);
    private permissions = inject(PermissionsService);

    @ViewChild(ThemeEmitterComponent) theme: ThemeEmitterComponent;
    modpackBuildResult = ModpackBuildResult;
    hasSteps = hasSteps;
    selectedBuildId = '';
    changesMarkdown: string;
    builderName = 'UKSF Bot';
    logOpen = false;
    cancelling = false;
    selectIncomingBuild = false;
    private durationTimer: ReturnType<typeof setInterval> | null = null;
    private liveDuration = '';

    ngOnInit(): void {
        this.modpackBuildService.connect(
            () => {
                if (this.builds.length > 0) {
                    this.checkRoute();
                } else {
                    this.selectBuild('');
                }
                this.updateDurationTimer();
            },
            (id: string) => {
                if (this.selectIncomingBuild) {
                    this.cancelling = false;
                    this.selectIncomingBuild = false;
                    this.selectBuild(id);
                }
            }
        );

        if (this.permissions.hasPermission(Permissions.ADMIN)) {
            this.modpackBuildProcessService.getBranches();
        }
    }

    ngOnDestroy(): void {
        this.clearDurationTimer();
        this.modpackBuildService.disconnect();
    }

    get branches() {
        return this.modpackBuildProcessService.branches;
    }

    get builds() {
        return this.modpackBuildService.builds;
    }

    get selectedBuild() {
        return this.builds.find((x: ModpackBuildSummary) => x.id === this.selectedBuildId);
    }

    checkRoute() {
        const build = this.route.snapshot.queryParams['build'];
        if (build && this.builds.findIndex((x) => x.id === build) !== -1) {
            this.selectBuild(build);
        } else {
            this.selectBuild(this.builds[0].id);
        }

        const log = this.route.snapshot.queryParams['log'];
        if (log) {
            this.logOpen = true;
        }
    }

    selectBuild(id: string) {
        this.selectedBuildId = id;
        this.updateDurationTimer();
        if (!this.selectedBuild) {
            this.changesMarkdown = '';
            this.closeLog();
        } else {
            this.modpackBuildProcessService.getBuilderName(
                this.selectedBuild.builderId,
                (name: string) => {
                    this.builderName = name;
                },
                () => {
                    this.builderName = 'UKSF Bot';
                }
            );
            this.changesMarkdown = parseMarkdownSync(this.selectedBuild.commit.message);
            if (this.logOpen) {
                this.openLog();
            }

            this.router.navigate([], { relativeTo: this.route, queryParams: { build: this.selectedBuildId }, queryParamsHandling: 'merge' });
        }
    }

    openLog() {
        this.logOpen = true;
        this.router.navigate([], { relativeTo: this.route, queryParams: { log: true }, queryParamsHandling: 'merge' });
    }

    closeLog() {
        this.logOpen = false;
        this.router.navigate([], { relativeTo: this.route, queryParams: { log: null, step: null, line: null }, queryParamsHandling: 'merge' });
    }

    newBuild() {
        this.modpackBuildProcessService.newBuild(() => {
            this.selectIncomingBuild = true;
        });
    }

    cancelBuild() {
        this.cancelling = true;
        this.modpackBuildProcessService.cancel(this.selectedBuild, () => {
            this.cancelling = false;
        });
    }

    canRebuild = (): boolean => {
        return this.selectedBuild.finished;
    };

    rebuild() {
        this.modpackBuildProcessService.rebuild(this.selectedBuild, () => {
            this.selectIncomingBuild = true;
        });
    }

    get duration() {
        if (this.selectedBuild.running) {
            return this.liveDuration;
        }
        return this.modpackBuildProcessService.duration(this.selectedBuild.startTime, this.selectedBuild.endTime);
    }

    private updateDurationTimer() {
        this.clearDurationTimer();
        if (this.selectedBuild?.running) {
            this.updateLiveDuration();
            this.durationTimer = setInterval(() => this.updateLiveDuration(), 1000);
        }
    }

    private updateLiveDuration() {
        this.liveDuration = this.modpackBuildProcessService.duration(this.selectedBuild.startTime, new Date());
    }

    private clearDurationTimer() {
        if (this.durationTimer) {
            clearInterval(this.durationTimer);
            this.durationTimer = null;
        }
    }

    get branch() {
        return this.modpackBuildProcessService.branch(this.selectedBuild.commit.branch);
    }

    get commit() {
        return this.selectedBuild.commit.after.substring(0, 7);
    }

    anyWarning(build: ModpackBuildSummary): boolean {
        return hasWarning(build);
    }

    getBuildColour(build: ModpackBuildSummary) {
        if (this.theme === undefined) {
            return { color: '' };
        }

        if (!build.running && !build.finished) {
            return { color: 'gray' };
        }

        if (build.running) {
            return { color: '#0c78ff' };
        }

        if (build.buildResult === ModpackBuildResult.FAILED) {
            return { color: 'red' };
        }

        if (build.buildResult === ModpackBuildResult.CANCELLED) {
            return { color: 'goldenrod' };
        }

        if (build.buildResult === ModpackBuildResult.WARNING || this.anyWarning(build)) {
            return { color: 'orangered' };
        }

        if (build.buildResult === ModpackBuildResult.SUCCESS) {
            return { color: 'green' };
        }

        if (build === this.selectedBuild) {
            return { color: this.theme.primaryColor };
        }

        return { color: this.theme.foregroundColor };
    }
}
