import { ModpackBuild } from '../models/modpack-build';
import { ModpackBuildResult } from '../models/modpack-build-result';
import { keepCurrentStep } from '../models/modpack-build-step';

export function mergeBuild(current: ModpackBuild, incoming: ModpackBuild): ModpackBuild {
    if (current.id !== incoming.id) {
        return incoming;
    }

    const count = Math.max(current.steps.length, incoming.steps.length);
    const steps = Array.from({ length: count }, (_, index) => {
        const live = current.steps[index];
        const next = incoming.steps[index];
        if (!next) {
            return live;
        }

        return !live || !keepCurrentStep(live, next) ? next : live;
    });
    return { ...incoming, steps };
}

export function chooseStepIndex(build: ModpackBuild): number {
    if (build.running) {
        return build.steps.findIndex((step) => step.running);
    }

    if (!build.finished) {
        return 0;
    }

    const match = (result: ModpackBuildResult) => build.steps.findIndex((step) => step.buildResult === result);
    let index = build.buildResult === ModpackBuildResult.FAILED ? match(ModpackBuildResult.FAILED)
        : build.buildResult === ModpackBuildResult.CANCELLED ? match(ModpackBuildResult.CANCELLED)
        : build.buildResult === ModpackBuildResult.WARNING ? match(ModpackBuildResult.WARNING)
        : build.steps.some((step) => step.buildResult === ModpackBuildResult.WARNING) ? match(ModpackBuildResult.SKIPPED)
        : build.steps.length - 1;
    if (index === -1) {
        index = build.steps.findIndex((step) => !step.finished) - 1;
        index = index < 0 ? 0 : index;
    }

    return index;
}
