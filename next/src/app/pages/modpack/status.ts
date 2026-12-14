import type { CSSProperties } from 'react';
import { BuildResult, type Build, type BuildStep, type BuildSummary } from './types';

export type Status = { label: string; icon: string; colour: string };

const queued: Status = { label: 'Queued', icon: 'schedule', colour: '#8a8272' };
const running: Status = { label: 'Running', icon: 'autorenew', colour: '#5aa0f0' };
const pending: Status = { label: 'Waiting', icon: 'radio_button_unchecked', colour: '#8a8272' };
const results: Record<BuildResult, Status> = {
    [BuildResult.None]: pending,
    [BuildResult.Success]: { label: 'Success', icon: 'check_circle', colour: '#6fb87a' },
    [BuildResult.Failed]: { label: 'Failed', icon: 'cancel', colour: '#ef6b5f' },
    [BuildResult.Cancelled]: { label: 'Cancelled', icon: 'stop_circle', colour: '#e0b040' },
    [BuildResult.Warning]: { label: 'Warning', icon: 'error', colour: '#e8913a' },
    [BuildResult.Skipped]: { label: 'Skipped', icon: 'block', colour: '#8a8272' }
};

export const tone = (colour: string) => ({ '--c': colour }) as CSSProperties;

export function hasWarning(build: BuildSummary & { steps?: BuildStep[] }): boolean {
    return build.hasWarning ?? build.steps?.some(step => step.buildResult === BuildResult.Warning) ?? false;
}

export function hasSteps(build: BuildSummary & { steps?: BuildStep[] }): boolean {
    return build.hasSteps ?? (build.steps?.length ?? 0) > 0;
}

export function buildStatus(build: BuildSummary): Status {
    if (build.running) return running;
    if (!build.finished) return queued;
    if (build.buildResult === BuildResult.Success && hasWarning(build)) return results[BuildResult.Warning];
    return results[build.buildResult];
}

export function stepStatus(step: BuildStep): Status {
    if (step.running) return running;
    if (!step.finished) return pending;
    return results[step.buildResult];
}

export function chooseStep(build: Build): number {
    const find = (result: BuildResult) => build.steps.findIndex(step => step.buildResult === result);
    if (build.running) return Math.max(0, build.steps.findIndex(step => step.running));
    if (!build.finished) return 0;
    let index = build.buildResult === BuildResult.Failed ? find(BuildResult.Failed)
        : build.buildResult === BuildResult.Cancelled ? find(BuildResult.Cancelled)
            : build.buildResult === BuildResult.Warning ? find(BuildResult.Warning)
                : hasWarning(build) ? find(BuildResult.Skipped)
                    : build.steps.length - 1;
    if (index === -1) index = Math.max(0, build.steps.findIndex(step => !step.finished) - 1);
    return Math.max(0, index);
}

export function logColour(step: BuildStep, index: number): string {
    if (index === 0 && step.running) return running.colour;
    if (index === 0 && step.finished && step.buildResult !== BuildResult.None) return results[step.buildResult].colour;
    return step.logs[index]?.colour || 'inherit';
}

const london = 'Europe/London';
const parts = (value: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: london, ...options }).format(new Date(value)).replace('Sept', 'Sep');

export const dayMonth = (value: string) => parts(value, { day: 'numeric', month: 'short' });
export const fullDate = (value: string) => parts(value, { day: 'numeric', month: 'short', year: 'numeric' });
export const dateTime = (value: string) => `${dayMonth(value)}, ${parts(value, { hour: '2-digit', minute: '2-digit', hour12: false })}`;

export function duration(start: string, end: string | number): string {
    const ms = Math.max(0, (typeof end === 'number' ? end : new Date(end).getTime()) - new Date(start).getTime());
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    return `${minutes}m ${String(seconds % 60).padStart(2, '0')}s`;
}

export function shortDuration(start: string, end: string): string {
    const seconds = Math.max(0, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 1000));
    return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`;
}

export function branchName(build: BuildSummary): string {
    const branch = build.commit?.branch?.replace('refs/heads/', '') ?? 'None';
    return branch === 'None' || !branch ? build.commit?.after?.substring(0, 7) ?? '' : branch;
}

export function commitLines(message: string | undefined): string[] {
    return (message ?? '').split('\n').map(line => line.replace(/<br\s*\/?>/g, '').trim()).filter(Boolean);
}
