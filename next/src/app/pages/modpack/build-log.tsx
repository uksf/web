import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Select } from '../../../ui/select';
import { PageFailed, PageLoading } from '../../states';
import { AdminButtons, buildMeta, StatusPill, stripAnsi, useNow, type BuildControls } from './build-detail';
import { useBuilderName } from './builds-data';
import { chooseStep, logColour, shortDuration, stepStatus, tone } from './status';
import type { Build, BuildSummary } from './types';

function useStepSelection(build: Build | undefined) {
    const [search, setSearch] = useSearchParams();
    const stepParam = Number(search.get('step')) || 0;
    const lineParam = Number(search.get('line')) || 0;
    const [manual, setManual] = useState<number | null>(stepParam ? stepParam - 1 : null);
    const automatic = build ? chooseStep(build) : 0;
    const runningIndex = build?.steps.findIndex((step) => step.running) ?? -1;
    const index = manual ?? automatic;
    const update = (step: number | null, line: number | null) =>
        setSearch(
            (current) => {
                if (step === null) {
                    current.delete('step');
                    current.delete('line');
                } else {
                    current.set('step', String(step + 1));
                    if (line === null) current.delete('line');
                    else current.set('line', String(line + 1));
                }
                return current;
            },
            { replace: true }
        );
    const selectStep = (step: number) => {
        setManual(step === runningIndex ? null : step);
        update(step === runningIndex ? null : step, null);
    };
    const selectLine = (line: number) => {
        if (lineParam === line + 1) update(index, null);
        else {
            setManual(index);
            update(index, line);
        }
    };
    return { index, line: lineParam ? lineParam - 1 : -1, selectStep, selectLine };
}

export function BuildLog({
    title,
    summary,
    build,
    controls,
    closeLink,
    phone,
    loadError,
    onRetry
}: {
    title: string;
    summary: BuildSummary;
    build?: Build;
    controls: BuildControls;
    closeLink: string;
    phone: boolean;
    loadError?: string;
    onRetry?: () => unknown;
}) {
    const builder = useBuilderName(summary.builderId);
    const now = useNow(summary.running);
    const { index, line, selectStep, selectLine } = useStepSelection(build);
    const [autoscroll, setAutoscroll] = useState(true);
    const output = useRef<HTMLDivElement>(null);
    const step = build?.steps[index];
    const logs = step?.logs ?? [];
    useLayoutEffect(() => {
        const box = output.current;
        if (!box) return;
        const selected = line >= 0 ? box.querySelector<HTMLElement>(`[data-line="${line}"]`) : null;
        if (selected) box.scrollTop = selected.offsetTop - box.clientHeight / 2;
        else if (!step?.running || autoscroll) box.scrollTop = box.scrollHeight;
    }, [logs.length, index, line, autoscroll, step?.running]);
    useEffect(() => {
        setAutoscroll(true);
    }, [index]);
    const status = step ? stepStatus(step) : null;
    const scrollButton = step?.running ? (
        <button
            type="button"
            className={`ib${autoscroll ? ' on' : ''} icb lg`}
            title={autoscroll ? 'Turn autoscroll off' : 'Turn autoscroll on'}
            aria-label="Autoscroll"
            aria-pressed={autoscroll}
            onClick={() => setAutoscroll(!autoscroll)}
        >
            <i className="mi">vertical_align_bottom</i>
        </button>
    ) : (
        <button
            type="button"
            className="ib icb lg"
            title="Scroll to bottom"
            aria-label="Scroll to bottom"
            onClick={() => {
                if (output.current) output.current.scrollTop = output.current.scrollHeight;
            }}
        >
            <i className="mi">vertical_align_bottom</i>
        </button>
    );
    const empty = !summary.running && !summary.finished ? 'Waiting for build to start...' : step && step.index > 0 && summary.running ? 'Waiting for previous step to finish...' : 'No output';
    const lines = (
        <div className="lgb" ref={output} role="log" aria-label={step ? `${step.name} output` : 'Build output'}>
            {logs.length ? (
                logs.map((item, lineIndex) => (
                    <div key={lineIndex} data-line={lineIndex} className={lineIndex === line ? 'on' : undefined} onClick={item.text ? () => selectLine(lineIndex) : undefined}>
                        {item.text ? (
                            <button
                                type="button"
                                className="ln"
                                title={lineIndex === line ? 'Deselect line' : 'Link to this line'}
                                aria-label={`Line ${lineIndex + 1}`}
                                aria-pressed={lineIndex === line}
                                onClick={event => { event.stopPropagation(); selectLine(lineIndex); }}
                            >
                                {lineIndex + 1}
                            </button>
                        ) : (
                            <i>{lineIndex + 1}</i>
                        )}
                        <span data-feedback-secret style={{ color: step ? logColour(step, lineIndex) : 'inherit' }}>{stripAnsi(item.text)}</span>
                    </div>
                ))
            ) : (
                <div>
                    <i>0</i>
                    <span>{empty}</span>
                </div>
            )}
        </div>
    );
    const meta = buildMeta(summary, builder, now);
    if (phone) {
        return (
            <>
                <div className="pah">
                    <Link to={closeLink} className="bk icb lg" aria-label="Back to build">
                        <i className="mi">arrow_back</i>
                    </Link>
                    <h1>{title}</h1>
                    <StatusPill build={summary} />
                </div>
                <div className="pdet">
                    <small>
                        {meta
                            .slice(1)
                            .map(([, value]) => value)
                            .join(' · ')}
                    </small>
                </div>
                <div className="pnav">
                    <AdminButtons build={summary} controls={controls} />
                </div>
                {build ? (
                    <div className="ptool">
                        <Select
                            className="pjump"
                            label="Build step"
                            value={String(index)}
                            options={build.steps.map((item) => ({ value: String(item.index), label: item.name }))}
                            onChange={(value) => selectStep(Number(value))}
                        >
                            <span className="mi" style={{ color: status?.colour }}>
                                {status?.icon}
                            </span>
                            <span>{step?.name}</span>
                            <small>{`Step ${index + 1} of ${build.steps.length}`}</small>
                            <span className="f" />
                            <i className="mi">expand_more</i>
                        </Select>
                        {scrollButton}
                    </div>
                ) : null}
                {build ? (
                    <div className="pn plog wide mpk-log">{lines}</div>
                ) : loadError ? (
                    <PageFailed title="This build did not load" detail={loadError} onRetry={onRetry} />
                ) : (
                    <PageLoading shape="lines" label="Loading the log" />
                )}
            </>
        );
    }
    return (
        <div className="p1body">
            <div className="lgh">
                <Link to={closeLink} className="bk icb lg" aria-label="Back to build">
                    <i className="mi">arrow_back</i>
                </Link>
                <div className="hd big">{title}</div>
                <StatusPill build={summary} />
                <div className="lgm">
                    {meta.map(([label, value]) => (
                        <span key={label}>
                            {label}
                            <b>{value}</b>
                        </span>
                    ))}
                </div>
                <span className="f" />
                <AdminButtons build={summary} controls={controls} />
            </div>
            {build ? (
                <div className="lgg">
                    <nav className="pn lgs list-flush" aria-label="Build steps">
                        {build.steps.map((item) => {
                            const itemStatus = stepStatus(item);
                            return (
                                <button
                                    type="button"
                                    className={item.index === index ? 'lrow s42 on' : 'lrow s42'}
                                    aria-current={item.index === index ? 'step' : undefined}
                                    style={tone(itemStatus.colour)}
                                    key={item.index}
                                    onClick={() => selectStep(item.index)}
                                >
                                    <i className="mi">{itemStatus.icon}</i>
                                    {item.name}
                                    <small>{item.finished ? shortDuration(item.startTime, item.endTime) : item.running ? shortDuration(item.startTime, new Date(now).toISOString()) : ''}</small>
                                </button>
                            );
                        })}
                    </nav>
                    <div className="pn lgp">
                        <div className="lgt" style={tone(status?.colour ?? '#8a8272')}>
                            <i className="mi">{status?.icon}</i>
                            <b>{step?.name}</b>
                            <span className="f" />
                            {scrollButton}
                        </div>
                        {lines}
                    </div>
                </div>
            ) : loadError ? (
                <PageFailed title="This build did not load" detail={loadError} onRetry={onRetry} />
            ) : (
                <PageLoading shape="lines" label="Loading the log" />
            )}
        </div>
    );
}
