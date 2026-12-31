import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Select } from '../../../ui/select';
import { useCore } from '../../core-context';
import { usePhone } from '../../shell/use-phone';
import { QueryView } from '../../states';
import { Back, ModpackFrame, useAccess, useTablet } from './frame';
import { NewReleaseDialog } from './new-release-dialog';
import { ReleaseDetail } from './release-detail';
import { useGameData, useReleases } from './releases-data';
import { dayMonth, fullDate } from './status';
import type { Release } from './types';

function ReleaseList({ releases, selected, admin, onNew, newDisabled }: { releases: Release[]; selected?: string; admin: boolean; onNew: () => void; newDisabled: boolean }) {
    return (
        <nav className="pn mrv" aria-label="Releases">
            {admin ? (
                <div className="add10">
                    <button type="button" className={newDisabled ? 'off' : ''} disabled={newDisabled} onClick={onNew}>
                        <i className="mi">add</i>New release
                    </button>
                </div>
            ) : null}
            <div className="sc10 list-rows">
                {releases.map((release) => (
                    <Link
                        to={`?version=${encodeURIComponent(release.version)}`}
                        replace
                        className={release.version === selected ? 'lrow s42 on' : 'lrow s42'}
                        aria-current={release.version === selected ? 'page' : undefined}
                        key={release.version}
                    >
                        {release.version}
                        <small>{release.isDraft ? <span className="dr">Draft</span> : dayMonth(release.timestamp)}</small>
                    </Link>
                ))}
            </div>
        </nav>
    );
}

function Picker({ releases, selected, onSelect }: { releases: Release[]; selected: Release; onSelect: (version: string) => void }) {
    return (
        <div className="pk8">
            <Select className="sel" label="Release" value={selected.version} options={releases.map((release) => ({ value: release.version, label: release.version }))} onChange={onSelect}>
                <span className="lb">Release</span>
                <b>{selected.version}</b>
                {selected.isDraft ? <span className="dr">Draft</span> : null}
                <span className="f" />
                <small>{selected.isDraft ? `Created ${fullDate(selected.timestamp)}` : `Released ${fullDate(selected.timestamp)}`}</small>
                <i className="mi">expand_more</i>
            </Select>
        </div>
    );
}

function PhoneList({ releases, admin, onNew, newDisabled }: { releases: Release[]; admin: boolean; onNew: () => void; newDisabled: boolean }) {
    return (
        <>
            {admin ? (
                <button type="button" className="gd" disabled={newDisabled} onClick={onNew}>
                    <i className="mi">add</i>New release
                </button>
            ) : null}
            <div className="pn mpk-list">
                {releases.map((release) => (
                    <Link to={`?version=${encodeURIComponent(release.version)}`} className="lrow s56 p5 stack prow" key={release.version}>
                        <span className="t">
                            <b>{release.version}</b>
                            {release.isDraft ? <span className="dr">Draft</span> : null}
                            <span className="f" />
                            <small>{release.isDraft ? '' : dayMonth(release.timestamp)}</small>
                            <i className="mi">chevron_right</i>
                        </span>
                    </Link>
                ))}
            </div>
        </>
    );
}

export function ReleasesPage() {
    const phone = usePhone();
    const tablet = useTablet();
    const { admin } = useAccess();
    const { messages } = useCore();
    const [search, setSearch] = useSearchParams();
    const [creating, setCreating] = useState(false);
    const query = useReleases();
    const exports = useGameData(admin);
    const releases = (query.data ?? []).filter((release) => !release.isDraft || admin);
    const param = search.get('version');
    const selected = releases.find((release) => release.version === param) ?? (phone ? undefined : releases[0]);
    const latestIsDraft = !!query.data?.length && query.data[0].isDraft;
    const select = (version: string) =>
        setSearch(
            (current) => {
                current.set('version', version);
                return current;
            },
            { replace: true }
        );
    useEffect(() => {
        if (!query.data || phone) return;
        if (selected && param !== selected.version) select(selected.version);
        if (!selected && param)
            setSearch(
                (current) => {
                    current.delete('version');
                    return current;
                },
                { replace: true }
            );
    }, [query.data, phone, selected?.version, param]);
    const openNew = () => {
        if (!query.data?.length) messages.attention('No previous release', { body: 'You can only create a new release after the first one exists' });
        else setCreating(true);
    };
    const created = (version: string) => void query.refetch().then(() => select(version));
    const exportData = selected ? exports.data?.find((item) => item.modpackVersion === selected.version) : undefined;
    const dialog = creating && query.data?.length ? <NewReleaseDialog previous={query.data[0].version} onClose={() => setCreating(false)} onCreated={created} /> : null;
    const detailHeader =
        phone && selected ? <Back to="/modpack/releases" label="Back to releases" title={selected.version} status={selected.isDraft ? <span className="dr">Draft</span> : undefined} /> : undefined;
    const tabletAction =
        tablet && !phone && admin ? (
            <button type="button" className={`gd${latestIsDraft ? ' off' : ''}`} disabled={latestIsDraft} onClick={openNew}>
                <i className="mi">add</i>New release
            </button>
        ) : null;
    return (
        <ModpackFrame actions={tabletAction} detail={detailHeader}>
            <QueryView shape="split" query={query} failed="Releases did not load">
                {() =>
                    phone ? (
                        selected ? (
                            <ReleaseDetail release={selected} admin={admin} exportData={exportData} />
                        ) : (
                            <PhoneList releases={releases} admin={admin} onNew={openNew} newDisabled={latestIsDraft} />
                        )
                    ) : (
                        <div className="p1body">
                            <div className="mrl">
                                {tablet ? (
                                    selected ? (
                                        <Picker releases={releases} selected={selected} onSelect={select} />
                                    ) : null
                                ) : (
                                    <ReleaseList releases={releases} selected={selected?.version} admin={admin} onNew={openNew} newDisabled={latestIsDraft} />
                                )}
                                {selected ? (
                                    <ReleaseDetail release={selected} admin={admin} exportData={exportData} />
                                ) : (
                                    <div className="pn mhint">
                                        <i className="mi">new_releases</i>
                                        <b>No releases yet</b>
                                    </div>
                                )}
                            </div>
                        </div>
                    )
                }
            </QueryView>
            {dialog}
        </ModpackFrame>
    );
}
