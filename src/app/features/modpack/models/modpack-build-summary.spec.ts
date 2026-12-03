import { describe, expect, it } from 'vitest';
import { hasSteps, hasWarning, ModpackBuildSummary } from './modpack-build-summary';
import { ModpackBuildResult } from './modpack-build-result';
import { ModpackBuildStep } from './modpack-build-step';

const summary = (fields: Partial<ModpackBuildSummary>) => ({ id: 'a', ...fields }) as ModpackBuildSummary;
const legacy = (results: ModpackBuildResult[]) =>
    ({ id: 'a', steps: results.map((buildResult) => ({ buildResult }) as ModpackBuildStep) }) as unknown as ModpackBuildSummary;

describe('modpack build summary', () => {
    it('reads the summary flags the API sends', () => {
        expect(hasSteps(summary({ hasSteps: true }))).toBe(true);
        expect(hasWarning(summary({ hasWarning: true }))).toBe(true);
        expect(hasSteps(summary({ hasSteps: false }))).toBe(false);
        expect(hasWarning(summary({ hasWarning: false }))).toBe(false);
    });

    it('works out the flags from steps when an older API sends full builds', () => {
        expect(hasSteps(legacy([ModpackBuildResult.SUCCESS]))).toBe(true);
        expect(hasWarning(legacy([ModpackBuildResult.SUCCESS, ModpackBuildResult.WARNING]))).toBe(true);
        expect(hasSteps(legacy([]))).toBe(false);
        expect(hasWarning(legacy([ModpackBuildResult.SUCCESS]))).toBe(false);
    });
});
