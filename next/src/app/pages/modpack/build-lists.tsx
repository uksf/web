import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { Select } from '../../../ui/select';
import type { BuildsKind, RcGroup } from './builds-data';
import { buildStatus, commitLines, dateTime, tone } from './status';
import { GameEnvironment, type BuildSummary } from './types';

const headline = (build: BuildSummary) => commitLines(build.commit?.message)[0] ?? '';
const rcLabel = (build: BuildSummary) => (build.environment === GameEnvironment.Release ? 'Release' : `RC #${build.buildNumber}`);

export function Empty({ icon, title, detail }: { icon: string; title: string; detail?: string }) {
    return (
        <div className="pn mhint" data-state="empty">
            <i className="mi">{icon}</i>
            <b>{title}</b>
            {detail}
        </div>
    );
}

export function DevList({ builds, selected, admin, onNew }: { builds: BuildSummary[]; selected?: string; admin: boolean; onNew: () => void }) {
    return (
        <nav className="pn mbv" aria-label="Dev builds">
            {admin ? (
                <div className="add10">
                    <button type="button" onClick={onNew}>
                        <i className="mi">add</i>New build
                    </button>
                </div>
            ) : null}
            <div className="sc10 list-rows">
                {builds.map((build) => {
                    const status = buildStatus(build);
                    return (
                        <Link
                            to={`?build=${build.id}`}
                            replace
                            className={build.id === selected ? 'lrow s56 on' : 'lrow s56'}
                            aria-current={build.id === selected ? 'page' : undefined}
                            style={tone(status.colour)}
                            key={build.id}
                        >
                            <i className="mi">{status.icon}</i>
                            <b>{`#${build.buildNumber}`}</b>
                            <span>
                                <em>{headline(build)}</em>
                                <small>
                                    <u className="bw" style={{ color: status.colour }}>
                                        {status.label}
                                    </u>
                                    {` · ${dateTime(build.startTime)}`}
                                </small>
                            </span>
                        </Link>
                    );
                })}
            </div>
        </nav>
    );
}

export function RcList({ groups, group, selected }: { groups: RcGroup[]; group?: string; selected?: string }) {
    return (
        <nav className="pn mrv list-rows" aria-label="Release candidates">
            {groups.map((item) => (
                <Fragment key={item.version}>
                    <Link to={`?version=${encodeURIComponent(item.version)}`} replace className="lrow" aria-expanded={item.version === group}>
                        {item.version}
                        <small>
                            <i className="mi">{item.version === group ? 'expand_more' : 'chevron_right'}</i>
                        </small>
                    </Link>
                    {item.version === group
                        ? item.builds.map((build) => {
                              const status = buildStatus(build);
                              return (
                                  <Link
                                      to={`?version=${encodeURIComponent(item.version)}&build=${build.id}`}
                                      replace
                                      className={`lrow sub${build.id === selected ? ' on' : ''}`}
                                      aria-current={build.id === selected ? 'page' : undefined}
                                      style={tone(status.colour)}
                                      key={build.id}
                                  >
                                      <i className="mi">{status.icon}</i>
                                      {rcLabel(build)}
                                  </Link>
                              );
                          })
                        : null}
                </Fragment>
            ))}
        </nav>
    );
}

export function Picker({ kind, builds, selected, onSelect }: { kind: BuildsKind; builds: BuildSummary[]; selected: BuildSummary; onSelect: (build: BuildSummary) => void }) {
    const status = buildStatus(selected);
    const label = (build: BuildSummary) => (kind === 'dev' ? `#${build.buildNumber}` : `${build.version} ${rcLabel(build)}`);
    return (
        <div className="pk8">
            <Select
                className="sel"
                label="Build"
                value={selected.id}
                options={builds.map((build) => ({ value: build.id, label: label(build) }))}
                onChange={(id) => {
                    const build = builds.find((item) => item.id === id);
                    if (build) onSelect(build);
                }}
            >
                <span className="lb">Build</span>
                <b>{label(selected)}</b>
                <i className="mi ic" style={tone(status.colour)}>
                    {status.icon}
                </i>
                <span className="f" />
                <small>{`${selected.commit?.branch?.replace('refs/heads/', '') ?? ''} · ${dateTime(selected.startTime)}`}</small>
                <i className="mi">expand_more</i>
            </Select>
        </div>
    );
}

export function PhoneDevList({ builds }: { builds: BuildSummary[] }) {
    return (
        <div className="pn mpk-list">
            {builds.map((build) => {
                const status = buildStatus(build);
                return (
                    <Link to={`?build=${build.id}`} className="lrow s56 p5 stack prow" style={tone(status.colour)} key={build.id}>
                        <span className="t">
                            <i className="mi">{status.icon}</i>
                            <b>{`#${build.buildNumber}`}</b>
                            <em>{headline(build)}</em>
                        </span>
                        <small>
                            <u className="bw" style={{ color: status.colour }}>
                                {status.label}
                            </u>
                            {` · ${dateTime(build.startTime)}`}
                        </small>
                    </Link>
                );
            })}
        </div>
    );
}

export function PhoneRcList({ groups }: { groups: RcGroup[] }) {
    const [open, setOpen] = useState(groups[0]?.version ?? '');
    return (
        <div className="pn mpk-list">
            {groups.map((group) => (
                <Fragment key={group.version}>
                    <button type="button" className="lrow s56 p5 stack prow" aria-expanded={open === group.version} onClick={() => setOpen(open === group.version ? '' : group.version)}>
                        <span className="t">
                            <b>{group.version}</b>
                            <span className="f" />
                            <i className="mi">{open === group.version ? 'expand_more' : 'chevron_right'}</i>
                        </span>
                    </button>
                    {open === group.version
                        ? group.builds.map((build) => {
                              const status = buildStatus(build);
                              return (
                                  <Link to={`?version=${encodeURIComponent(group.version)}&build=${build.id}`} className="lrow s56 p5 stack prow sub" style={tone(status.colour)} key={build.id}>
                                      <span className="t">
                                          <i className="mi">{status.icon}</i>
                                          {rcLabel(build)}
                                          <span className="f" />
                                          <i className="mi">chevron_right</i>
                                      </span>
                                  </Link>
                              );
                          })
                        : null}
                </Fragment>
            ))}
        </div>
    );
}
