import { BusyButton } from '../../../ui/busy-button';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageFailed } from '../../states';
import { useBuilderName } from './builds-data';
import { branchName, buildStatus, commitLines, dateTime, duration, hasSteps, shortDuration, stepStatus, tone } from './status';
import { BuildResult, type Build, type BuildSummary } from './types';

export function useNow(active: boolean): number {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        if (!active) return;
        setNow(Date.now());
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, [active]);
    return now;
}

export type BuildControls = { admin: boolean; canRebuild: boolean; cancelled: boolean; cancelling: boolean; rebuilding: boolean; onCancel: () => void; onRebuild: () => void };

export function StatusPill({ build }: { build: BuildSummary }) {
    const status = buildStatus(build);
    return (
        <span className="st" style={tone(status.colour)}>
            <i className="mi">{status.icon}</i>
            {status.label}
        </span>
    );
}

export function AdminButtons({ build, controls }: { build: BuildSummary; controls: BuildControls }) {
    if (!controls.admin) return null;
    return (
        <>
            {!build.finished && !controls.cancelled ? (
                <BusyButton busy={controls.cancelling} type="button" className="gb" onClick={controls.onCancel}>
                    <i className="mi">stop</i>Cancel build
                </BusyButton>
            ) : null}
            {controls.canRebuild ? (
                <BusyButton busy={controls.rebuilding} type="button" className="gb" onClick={controls.onRebuild}>
                    <i className="mi">replay</i>Rebuild
                </BusyButton>
            ) : null}
        </>
    );
}

export function buildMeta(build: BuildSummary, builder: string, now: number): [string, string][] {
    const branch = build.commit?.branch?.replace('refs/heads/', '');
    return [
        ['Started', dateTime(build.startTime)],
        ...(build.running ? [['Running for', duration(build.startTime, now)] as [string, string]] : build.finished ? [['Took', duration(build.startTime, build.endTime)] as [string, string]] : []),
        [branch && branch !== 'None' ? 'Branch' : 'Commit', branchName(build)],
        ['Built by', builder]
    ];
}

function FailedExcerpt({ build, logLink }: { build: Build; logLink: (step: number, line?: number) => string }) {
    const step = build.steps.find((item) => item.buildResult === BuildResult.Failed);
    if (!step) return null;
    const lines = step.logs.map((item, index) => ({ ...item, index })).filter((item) => item.text.trim());
    const tail = lines.slice(-6);
    const line = tail.length ? tail[0].index + 1 : undefined;
    return (
        <div className="ferr2" role="note">
            <i className="mi">error</i>
            <div>
                <b>{`${step.name} failed`}</b>
                {tail.length ? <pre data-feedback-secret>{tail.map((item) => stripAnsi(item.text)).join('\n')}</pre> : null}
                <Link to={logLink(step.index + 1, line)}>{line ? `Open the log at line ${line}` : 'Open the log'}</Link>
            </div>
        </div>
    );
}

export function stripAnsi(text: string): string {
    return text.replace(new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*[A-Za-z]`, 'g'), '');
}

export function BuildDetail({
    title,
    summary,
    build,
    controls,
    logLink,
    phone,
    loadError,
    onRetry
}: {
    title: string;
    summary: BuildSummary;
    build?: Build;
    controls: BuildControls;
    logLink: (step?: number, line?: number) => string;
    phone: boolean;
    loadError?: string;
    onRetry?: () => unknown;
}) {
    const builder = useBuilderName(summary.builderId);
    const now = useNow(summary.running);
    const meta = buildMeta(summary, builder, now);
    const changes = commitLines(summary.commit?.message);
    const steps = build?.steps ?? [];
    const logButton = hasSteps(build ?? summary) ? (
        <Link to={logLink()} className="gd">
            <i className="mi">terminal</i>Build log
        </Link>
    ) : null;
    const missing = !build && loadError ? <PageFailed title="This build did not load" detail={loadError} onRetry={onRetry} /> : null;
    const stepList = steps.length ? (
        <>
            <h3>Steps</h3>
            <div className={phone ? 'pn mpk-list' : 'mbs list-flush'}>
                {steps.map((step) => {
                    const status = stepStatus(step);
                    return (
                        <Link to={logLink(step.index + 1)} className={phone ? 'lrow s42 pstp' : step.running ? 'lrow s42 cur' : 'lrow s42'} style={tone(status.colour)} key={step.index}>
                            <span className={phone ? 'psn' : 'n'}>{step.index + 1}</span>
                            <i className="mi">{status.icon}</i>
                            {step.name}
                            {phone ? (
                                <small>{step.finished ? shortDuration(step.startTime, step.endTime) : ''}</small>
                            ) : (
                                <span className="t">{step.finished ? shortDuration(step.startTime, step.endTime) : ''}</span>
                            )}
                        </Link>
                    );
                })}
            </div>
        </>
    ) : null;
    if (phone) {
        return (
            <>
                <div className="pnav">
                    <AdminButtons build={summary} controls={controls} />
                    {logButton}
                </div>
                <div className="pn pmeta">
                    {meta.map(([label, value]) => (
                        <span key={label}>
                            <small>{label}</small>
                            <b>{value}</b>
                        </span>
                    ))}
                </div>
                {build ? <FailedExcerpt build={build} logLink={logLink} /> : missing}
                <h3>Changes</h3>
                <ul className="mbc">
                    {changes.map((change, index) => (
                        <li key={index}>{change}</li>
                    ))}
                </ul>
                {stepList}
            </>
        );
    }
    return (
        <section className="pn mbd" aria-label={title}>
            <div className="mbh">
                <div className="hd big">{title}</div>
                <StatusPill build={summary} />
                <span className="f" />
                <AdminButtons build={summary} controls={controls} />
                {logButton}
            </div>
            <div className="mbm">
                {meta.map(([label, value]) => (
                    <span key={label}>
                        <small>{label}</small>
                        <b>{value}</b>
                    </span>
                ))}
            </div>
            {build ? <FailedExcerpt build={build} logLink={logLink} /> : missing}
            <h3>Changes</h3>
            <ul className="mbc">
                {changes.map((change, index) => (
                    <li key={index}>{change}</li>
                ))}
            </ul>
            {stepList}
        </section>
    );
}
