import { useRunning } from '../../../ui/use-running';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCore } from '../../core-context';
import { usePhone } from '../../shell/use-phone';
import { QueryView } from '../../states';
import { BuildDetail, type BuildControls } from './build-detail';
import { BuildLog } from './build-log';
import { DevList, Empty, PhoneDevList, PhoneRcList, Picker, RcList } from './build-lists';
import { groupRcs, useBranches, useBuild, useBuildList, type BuildsKind, type CreatedBuild, type RcGroup } from './builds-data';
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
    const [cancelled, setCancelled] = useState(false);
    const { track, running } = useRunning();
    const locks = useRef(new Set<string>());
    const [created, setCreated] = useState<string | null>(null);
    const call = useCall<CreatedBuild>();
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
    const query = useBuildList(kind);
    const builds = query.data ?? [];
    const arrived = created ? builds.find(item => item.id === created) : undefined;
    useEffect(() => {
        if (!arrived) return;
        setCreated(null);
        choose(arrived);
    }, [arrived]);
    const selectCreated = (result: CreatedBuild) => setCreated(result?.id ?? null);
    const { groups, group, build: selected } = selection(kind, builds, search, !phone);
    const selectedId = useRef(selected?.id);
    selectedId.current = selected?.id;
    const detail = useBuild(selected);
    const build = detail.build;
    const loadError = detail.query.isError ? detail.query.error?.error || 'This build did not load' : '';
    const retryDetail = () => detail.query.refetch();
    useEffect(() => {
        if (!query.data || phone || !selected) return;
        if (search.get('build') !== selected.id && (kind === 'rc' || !search.get('build'))) choose(selected);
    }, [query.data, phone, selected?.id]);
    useEffect(() => setCancelled(false), [selected?.id]);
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
    const showError = (error: { error?: string }) => messages.failed(error.error || 'The request failed');
    const send = (key: string, path: string, body?: unknown) => {
        locks.current.add(key);
        return track(key, call.mutateAsync({ method: 'POST', path, body })).finally(() => locks.current.delete(key));
    };
    const cancelKey = `cancel:${selected?.id}`;
    const rebuildKey = `rebuild:${selected?.id}`;
    const controls: BuildControls = {
        admin,
        cancelled,
        cancelling: running(cancelKey),
        rebuilding: running(rebuildKey),
        canRebuild: selected ? canRebuild(kind, selected, groups) : false,
        onCancel: () => {
            if (!selected || locks.current.has(cancelKey)) return;
            const id = selected.id;
            void send(cancelKey, `/modpack/builds/${id}/cancel`).then(() => { if (selectedId.current === id) setCancelled(true); }, showError);
        },
        onRebuild: () => {
            if (!selected || locks.current.has(rebuildKey)) return;
            void send(rebuildKey, `/modpack/builds/${selected.id}/rebuild`).then(selectCreated, showError);
        }
    };
    const run = (body: NewBuild) => {
        void send('create', '/modpack/newbuild', body)
            .then(selectCreated, showError)
            .finally(() => setCreating(false));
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
    const headerAction = canCreate && !phone && (tablet || (query.data && !builds.length)) && !logOpen ? newButton : null;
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
            <QueryView shape="split" query={query} failed={kind === 'dev' ? 'Dev builds did not load' : 'RC builds did not load'}>
                {body}
            </QueryView>
            {creating ? (
                <NewBuildDialog
                    branches={branchList}
                    branchError={branchError}
                    pending={running('create')}
                    onClose={() => setCreating(false)}
                    onRetryBranches={() => branches.refetch()}
                    onRun={run}
                />
            ) : null}
        </ModpackFrame>
    );
}

export const DevBuildsPage = () => <BuildsPage kind="dev" />;
export const RcBuildsPage = () => <BuildsPage kind="rc" />;
