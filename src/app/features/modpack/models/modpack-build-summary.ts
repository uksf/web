import { GithubCommit } from '@app/shared/models/github-commit';
import { GameEnvironment } from '@app/shared/models/game-environment';
import { ModpackBuildResult } from './modpack-build-result';
import { ModpackBuildStep } from './modpack-build-step';

export interface ModpackBuildSummary {
    id: string;
    version: string;
    buildNumber: number;
    commit: GithubCommit;
    running: boolean;
    finished: boolean;
    startTime: Date;
    endTime: Date;
    buildResult: ModpackBuildResult;
    builderId: string;
    isRebuild: boolean;
    environment: GameEnvironment;
    hasSteps: boolean;
    hasWarning: boolean;
}

type BuildFromAnyApi = ModpackBuildSummary & { steps?: ModpackBuildStep[] };

export function hasSteps(build: BuildFromAnyApi): boolean {
    return build.hasSteps ?? (build.steps?.length ?? 0) > 0;
}

export function hasWarning(build: BuildFromAnyApi): boolean {
    return build.hasWarning ?? build.steps?.some((step) => step.buildResult === ModpackBuildResult.WARNING) ?? false;
}
