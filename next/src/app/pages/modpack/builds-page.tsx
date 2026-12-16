import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCore } from '../../core-context';
import { usePhone } from '../../shell/use-phone';
import { QueryView } from '../../states';
import { BuildDetail, type BuildControls } from './build-detail';
import { BuildLog } from './build-log';
import { DevList, Empty, PhoneDevList, PhoneRcList, Picker, RcList } from './build-lists';
import { groupRcs, matchesRequestedBuild, useBranches, useBuild, useBuildList, type BuildsKind, type RcGroup, type RequestedBuild } from './builds-data';
import { useCall } from './call';
import { Back, ModpackFrame, useAccess, useTablet } from './frame';
import { NewBuildDialog } from './new-build-dialog';
import { GameEnvironment, BuildResult, type BuildSummary, type NewBuild } from './types';
import { StatusPill } from './build-detail';

function title(kind: BuildsKind, build: BuildSummary, short: boolean): string {
    if (kind === 'dev') return short ? `#${build.buildNumber}` : `Dev build #${build.buildNumber}`;
    if (build.environment === GameEnvironment.Release) return short ? 'Release' : `Release ${build.version}`;
    return short ? `RC #${build.buildNumber}` : `${build.version} RC #${build.buildNumber}`;
}

function selection(kind: BuildsKind, builds: BuildSummary[], search: URLSearchParams, auto: boolean) {
    const buildParam = search.get('build');
    if (kind === 'dev') {
        const build = buildParam ? builds.find((item) => item.id === buildParam) : auto ? builds[0] : undefined;
        return { groups: [] as RcGroup[], group: undefined, build };
    }
    const groups = groupRcs(builds);
    const versionParam = search.get('version');
    const group = groups.find((item) => item.version === versionParam) ?? (auto ? groups[0] : undefined);
    const build = group ? (group.builds.find((item) => item.id === buildParam) ?? (auto || versionParam ? group.builds[0] : undefined)) : undefined;
    return { groups, group, build };
}

function canRebuild(kind: BuildsKind, build: BuildSummary, groups: RcGroup[]): boolean {
    if (kind === 'dev') return build.finished;
    if (build.environment === GameEnvironment.Release && build.buildResult === BuildResult.Warning) return false;
    return groups[0]?.builds[0]?.id === build.id && build.finished;
}

function BuildsPage({ kind }: { kind: BuildsKind }) {
    const phone = usePhone();
    const tablet = useTablet();
    const { admin } = useAccess();
    const { messages } = useCore();
    const [search, setSearch] = useSearchParams();
    const [creating, setCreating] = useState(false);
    const [cancelling, setCancelling] = useState(false);
    const [rebuilding, setRebuilding] = useState(false);
    const rebuildLock = useRef(false);
    const expected = useRef<{ request: RequestedBuild; known: Set<string> } | null>(null);
    const expiry = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const call = useCall();
    const branches = useBranches(admin && kind === 'dev');
    const choose = (build: BuildSummary) =>
        setSearch(
            (current) => {
                if (kind === 'rc') current.set('version', build.version);
                current.set('build', build.id);
                current.delete('step');
                current.delete('line');
                return current;
            },
            { replace: true }
        );
    const query = useBuildList(kind, (build) => {
        const wanted = expected.current;
        if (!wanted || wanted.known.has(build.id) || !matchesRequestedBuild(build, wanted.request)) return;
        expected.current = null;
        clearTimeout(expiry.current);
        setCancelling(false);
        choose(build);
    });
    const builds = query.data ?? [];
    const expectBuild = (request: RequestedBuild) => {
        clearTimeout(expiry.current);
        const pending = { request, known: new Set(builds.map(item => item.id)) };
        expected.current = pending;
        expiry.current = setTimeout(() => { if (expected.current === pending) expected.current = null; }, 120000);
    };
    useEffect(() => () => clearTimeout(expiry.current), []);
    const { groups, group, build: selected } = selection(kind, builds, search, !phone);
    const detail = useBuild(selected);
    const build = detail.build;
    const loadError = detail.query.isError ? detail.query.error?.error || 'This build did not load' : '';
    const retryDetail = () => {
        void detail.query.refetch();
    };
    useEffect(() => {
        if (!query.data || phone || !selected) return;
        if (search.get('build') !== selected.id && (kind === 'rc' || !search.get('build'))) choose(selected);
    }, [query.data, phone, selected?.id]);
    useEffect(() => setCancelling(false), [selected?.id]);
    const link = (changes: Record<string, string | null>) => {
        const next = new URLSearchParams(search);
        for (const [key, value] of Object.entries(changes))
            if (value === null) next.delete(key);
            else next.set(key, value);
        return `?${next.toString()}`;
    };
    const logLink = (step?: number, line?: number) => link({ log: 'true', step: step ? String(step) : null, line: line ? String(line) : null });
    const closeLog = link({ log: null, step: null, line: null });
    const backToList = kind === 'dev' ? '/modpack/builds-dev' : '/modpack/builds-rc';
    const showError = (error: { error?: string }) => messages.show(error.error || 'The request failed');
    const controls: BuildControls = {
        admin,
        cancelling,
        rebuilding,
        canRebuild: selected ? canRebuild(kind, selected, groups) : false,
        onCancel: () => {
            if (!selected || cancelling) return;
            setCancelling(true);
            call.mutate(
                { method: 'POST', path: `/modpack/builds/${selected.id}/cancel` },
                {
                    onError: (error) => {
                        setCancelling(false);
                        showError(error);
                    }
                }
            );
        },
        onRebuild: () => {
            if (!selected || rebuildLock.current) return;
            rebuildLock.current = true;
            setRebuilding(true);
            expectBuild({ kind: 'rebuild', number: selected.buildNumber, environment: selected.environment, version: selected.version });
            void call.mutateAsync({ method: 'POST', path: `/modpack/builds/${selected.id}/rebuild` })
                .catch(error => { expected.current = null; showError(error); })
                .finally(() => { rebuildLock.current = false; setRebuilding(false); });
        }
    };
    const run = (body: NewBuild) => {
        expectBuild({ kind: 'new', reference: body.reference });
        call.mutate(
            { method: 'POST', path: '/modpack/newbuild', body },
            {
                onSuccess: () => setCreating(false),
                onError: (error) => {
                    expected.current = null;
                    setCreating(false);
                    showError(error);
                }
            }
        );
    };
    const branchList = branches.data ?? [];
    const branchError = branches.isError ? branches.error?.error || 'Branches did not load' : '';
    const canCreate = admin && kind === 'dev';
    const newButton = (
        <button type="button" className="gd" onClick={() => setCreating(true)}>
            <i className="mi">add</i>New build
        </button>
    );
    const logOpen = !!search.get('log') && !!selected;
    const phoneDetail =
        phone && selected ? (
            <Back to={backToList} label={kind === 'dev' ? 'Back to dev builds' : 'Back to RC builds'} title={title(kind, selected, true)} status={<StatusPill build={selected} />} />
        ) : undefined;
    const headerAction = canCreate && !phone && (tablet || !builds.length) && !logOpen ? newButton : null;
    const empty =
        kind === 'dev' ? (
            <Empty icon="construction" title="No dev builds yet" detail={canCreate ? 'Start one with New build' : undefined} />
        ) : (
            <Empty icon="inventory_2" title="No release candidates yet" detail="A release candidate appears here when an admin creates a release" />
        );
    const body = () => {
        if (!builds.length)
            return phone ? (
                <>
                    {canCreate ? newButton : null}
                    {empty}
                </>
            ) : (
                <div className="p1body">{empty}</div>
            );
        if (logOpen && selected)
            return (
                <BuildLog title={title(kind, selected, phone)} summary={selected} build={build} controls={controls} closeLink={closeLog} phone={phone} loadError={loadError} onRetry={retryDetail} />
            );
        if (phone) {
            if (selected)
                return <BuildDetail title={title(kind, selected, true)} summary={selected} build={build} controls={controls} logLink={logLink} phone loadError={loadError} onRetry={retryDetail} />;
            return kind === 'dev' ? (
                <>
                    {canCreate ? newButton : null}
                    <PhoneDevList builds={builds} />
                </>
            ) : (
                <PhoneRcList groups={groups} />
            );
        }
        const pickerBuilds = kind === 'rc' ? groups.flatMap((item) => item.builds) : builds;
        const list = tablet ? (
            selected ? (
                <Picker kind={kind} builds={pickerBuilds} selected={selected} onSelect={choose} />
            ) : null
        ) : kind === 'dev' ? (
            <DevList builds={builds} selected={selected?.id} admin={canCreate} onNew={() => setCreating(true)} />
        ) : (
            <RcList groups={groups} group={group?.version} selected={selected?.id} />
        );
        return (
            <div className="p1body">
                <div className="mbl">
                    {list}
                    {selected ? (
                        <BuildDetail
                            title={title(kind, selected, false)}
                            summary={selected}
                            build={build}
                            controls={controls}
                            logLink={logLink}
                            phone={false}
                            loadError={loadError}
                            onRetry={retryDetail}
                        />
                    ) : (
                        <Empty icon="touch_app" title="No build selected" detail="Select a build to see its changes and steps" />
                    )}
                </div>
            </div>
        );
    };
    return (
        <ModpackFrame actions={headerAction} detail={logOpen ? <></> : phoneDetail}>
            <QueryView query={query} failed={kind === 'dev' ? 'Dev builds did not load' : 'RC builds did not load'}>
                {body}
            </QueryView>
            {creating ? (
                <NewBuildDialog
                    branches={branchList}
                    branchError={branchError}
                    pending={call.isPending}
                    onClose={() => setCreating(false)}
                    onRetryBranches={() => void branches.refetch()}
                    onRun={run}
                />
            ) : null}
        </ModpackFrame>
    );
}

export const DevBuildsPage = () => <BuildsPage kind="dev" />;
export const RcBuildsPage = () => <BuildsPage kind="rc" />;
