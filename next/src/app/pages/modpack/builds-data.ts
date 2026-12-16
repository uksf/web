import { useEffect } from 'react';
import { useHub } from '../../hubs';
import { useApiQuery } from '../../query';
import { useLiveQuery } from '../../live-query';
import { type Build, type BuildStep, type BuildSummary } from './types';

export type BuildsKind = 'dev' | 'rc';
export type RcGroup = { version: string; builds: BuildSummary[] };
export type CreatedBuild = { id: string } | null;

const listPath: Record<BuildsKind, string> = { dev: '/modpack/builds', rc: '/modpack/rcs' };
const listEvent: Record<BuildsKind, string> = { dev: 'ReceiveBuild', rc: 'ReceiveReleaseCandidateBuild' };

const byNumber = (a: BuildSummary, b: BuildSummary) => b.buildNumber - a.buildNumber;
const phase = (build: BuildSummary) => build.finished ? 2 : build.running ? 1 : 0;

export function patchBuild(builds: BuildSummary[] | undefined, build: BuildSummary): BuildSummary[] {
    const current = builds?.find(item => item.id === build.id);
    if (current && phase(build) < phase(current)) return builds ?? [];
    const list = (builds ?? []).filter(item => item.id !== build.id);
    return [build, ...list].sort(byNumber);
}

export function groupRcs(builds: BuildSummary[]): RcGroup[] {
    const versions = [...new Set(builds.map(build => build.version))].sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    return versions.map(version => ({ version, builds: builds.filter(build => build.version === version).sort(byNumber) }));
}

export function useBuildList(kind: BuildsKind) {
    const path = listPath[kind];
    const { query, publish } = useLiveQuery<BuildSummary[]>(path);
    useHub('modpack', {
        [listEvent[kind]]: (...args: unknown[]) => {
            const build = args[0] as BuildSummary;
            publish(current => patchBuild(current, build));
        }
    }, () => void query.refetch());
    return query;
}

function dropsLoggedLine(next: BuildStep, current: BuildStep): boolean {
    if (next.logs.length >= current.logs.length) return false;
    return next.logs.every((line, index) => line.text === current.logs[index].text && line.colour === current.logs[index].colour);
}

const staleStep = (current: BuildStep, step: BuildStep) => {
    const known = current.revision ?? 0;
    const incoming = step.revision ?? 0;
    if (incoming <= 0) return known > 0;
    return known > 0 && incoming < known;
};

export function replaceStep(steps: BuildStep[], step: BuildStep): BuildStep[] {
    const current = steps.find(item => item.index === step.index);
    if (!current) return [...steps, step];
    if (staleStep(current, step)) return steps;
    if ((step.revision ?? 0) <= 0 && ((current.finished && !step.finished) || dropsLoggedLine(step, current))) return steps;
    return steps.map(item => item.index === step.index ? step : item);
}

export function useBuild(summary: BuildSummary | undefined) {
    const path = summary ? `/modpack/builds/${summary.id}` : null;
    const { query, publish } = useLiveQuery<Build>(path);
    const live = !!summary && !summary.finished;
    useHub(live ? `modpack?buildId=${summary.id}` : null, {
        ReceiveBuildStep: (...args: unknown[]) => {
            const step = args[0] as BuildStep;
            publish(current => ({ ...current, steps: replaceStep(current.steps, step) }));
        }
    }, () => void query.refetch());
    const state = summary ? `${summary.running}|${summary.finished}|${summary.buildResult}` : '';
    useEffect(() => { if (query.data) void query.refetch(); }, [state]);
    const merged: Build | undefined = query.data && summary ? { ...query.data, running: summary.running, finished: summary.finished, buildResult: summary.buildResult, startTime: summary.startTime, endTime: summary.endTime } : undefined;
    return { query, build: merged };
}

export function useBuilderName(id: string | undefined) {
    const query = useApiQuery<string>(id ? `/displayName/${id}` : null, { staleTime: 300_000, retry: false });
    return query.data || 'UKSF Bot';
}

export function useBranches(admin: boolean) {
    return useApiQuery<string[]>(admin ? '/github/branches' : null);
}
