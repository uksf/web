import { useEffect } from 'react';
import { useHub } from '../../hubs';
import { useApiQuery, useSetApiData } from '../../query';
import { GameEnvironment, type Build, type BuildStep, type BuildSummary } from './types';

export type BuildsKind = 'dev' | 'rc';
export type RcGroup = { version: string; builds: BuildSummary[] };
export type RequestedBuild = { kind: 'new'; reference: string } | { kind: 'rebuild'; number: number; environment: number; version: string };

const commitSha = /^[a-fA-F0-9]{40}$/;

export function matchesRequestedBuild(build: BuildSummary, requested: RequestedBuild): boolean {
    if (requested.kind === 'rebuild') {
        const message = requested.environment === GameEnvironment.Release ? `Re-deployment of release ${requested.version}` : `Rebuild of #${requested.number}`;
        return build.isRebuild && build.environment === requested.environment && build.version === requested.version && build.commit?.message === message;
    }
    const commit = build.commit;
    if (!commit) return false;
    if (commitSha.test(requested.reference)) return commit.after.toLowerCase() === requested.reference.toLowerCase();
    return commit.branch.replace(/^refs\/heads\//, '') === requested.reference;
}

const listPath: Record<BuildsKind, string> = { dev: '/modpack/builds', rc: '/modpack/rcs' };
const listEvent: Record<BuildsKind, string> = { dev: 'ReceiveBuild', rc: 'ReceiveReleaseCandidateBuild' };

const byNumber = (a: BuildSummary, b: BuildSummary) => b.buildNumber - a.buildNumber;

export function patchBuild(builds: BuildSummary[] | undefined, build: BuildSummary): BuildSummary[] {
    const list = (builds ?? []).filter(item => item.id !== build.id);
    return [build, ...list].sort(byNumber);
}

export function groupRcs(builds: BuildSummary[]): RcGroup[] {
    const versions = [...new Set(builds.map(build => build.version))].sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    return versions.map(version => ({ version, builds: builds.filter(build => build.version === version).sort(byNumber) }));
}

export function useBuildList(kind: BuildsKind, onIncoming: (build: BuildSummary) => void) {
    const path = listPath[kind];
    const query = useApiQuery<BuildSummary[]>(path, { staleTime: 0 });
    const setData = useSetApiData();
    useHub('modpack', {
        [listEvent[kind]]: (...args: unknown[]) => {
            const build = args[0] as BuildSummary;
            setData<BuildSummary[]>(path, current => patchBuild(current, build));
            onIncoming(build);
        }
    }, () => void query.refetch());
    return query;
}

export function replaceStep(steps: BuildStep[], step: BuildStep): BuildStep[] {
    return steps.some(item => item.index === step.index) ? steps.map(item => item.index === step.index ? step : item) : [...steps, step];
}

export function useBuild(summary: BuildSummary | undefined) {
    const path = summary ? `/modpack/builds/${summary.id}` : null;
    const query = useApiQuery<Build>(path, { staleTime: 0 });
    const setData = useSetApiData();
    const live = !!summary && !summary.finished;
    useHub(live ? `modpack?buildId=${summary.id}` : null, {
        ReceiveBuildStep: (...args: unknown[]) => {
            const step = args[0] as BuildStep;
            if (path) setData<Build | undefined>(path, current => current && { ...current, steps: replaceStep(current.steps, step) });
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
