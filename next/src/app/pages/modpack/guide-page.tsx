import { Fragment, useLayoutEffect, useRef, useState } from 'react';
import { Select } from '../../../ui/select';
import { usePhone } from '../../shell/use-phone';
import { ImageViewer } from '../../../ui/image-viewer';
import { ModpackFrame } from './frame';
import { arma3SyncUrl, autoconfigUrl, guideSteps, troubleshooting, type GuideStep } from './guide-data';

function Item({ text }: { text: string }) {
    if (!text.includes(autoconfigUrl)) return <li>{text}</li>;
    const [before, after] = text.split(autoconfigUrl);
    return (
        <li>
            {before}
            <span className="mk">{autoconfigUrl}</span>
            {after}
        </li>
    );
}

function Shots({ step, captions }: { step: GuideStep; captions?: boolean }) {
    const [open, setOpen] = useState<number>();
    if (!step.shots.length) return <span />;
    const images = step.shots.map(([caption, file]) => ({ caption, src: `/modpack-guide/${file}.png` }));
    return (
        <div className="mgim">
            {images.map(({ caption, src }, index) => (
                <button type="button" className={images.length > 1 ? 'shot s' : 'shot'} key={src} aria-label={`${caption}, open full size`} onClick={() => setOpen(index)}>
                    <img src={src} alt={caption} loading="lazy" />
                    {captions ? <span>{caption}</span> : null}
                </button>
            ))}
            {open === undefined ? null : <ImageViewer images={images} start={open} onClose={() => setOpen(undefined)} />}
        </div>
    );
}

function Troubleshooting() {
    return (
        <section className="pn mgt" id="guide-help">
            <div className="hd">Troubleshooting</div>
            <p>If you can't fix your issue, ask an SR1 for help</p>
            {troubleshooting.map(([title, items]) => (
                <Fragment key={title}>
                    <h4>{title}</h4>
                    <ul>
                        {items.map((item) => (
                            <li key={item}>{item}</li>
                        ))}
                    </ul>
                </Fragment>
            ))}
        </section>
    );
}

const guideGroups = [
    ['Arma3Sync', 0, 2],
    ['Repository', 2, 6],
    ['Game and radio', 6, 9]
] as const;

function GuideIndex({ current, onSelect }: { current: number; onSelect: (index: number) => void }) {
    return (
        <nav className="pn mgidx" aria-label="Guide steps">
            {guideGroups.map(([label, start, end]) => (
                <Fragment key={label}>
                    <div className="k">{label}</div>
                    {guideSteps.slice(start, end).map((item, index) => {
                        const at = start + index;
                        return (
                            <button type="button" className={current === at ? 'on' : ''} key={item.title} onClick={() => onSelect(at)}>
                                <i aria-hidden="true">{at + 1}</i>
                                {item.title}
                            </button>
                        );
                    })}
                </Fragment>
            ))}
            <div className="k">Help</div>
            <a
                className={current === guideSteps.length ? 'on' : ''}
                href="#guide-help"
                onClick={(event) => {
                    event.preventDefault();
                    onSelect(guideSteps.length);
                }}
            >
                <i className="mi">help_outline</i>Troubleshooting
            </a>
        </nav>
    );
}

function DesktopGuide() {
    const [current, setCurrent] = useState(0);
    const help = current === guideSteps.length;
    const step = guideSteps[Math.min(current, guideSteps.length - 1)];
    const layout = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => { layout.current?.closest('.modpack')?.scrollTo(0, 0); }, [current]);
    return (
        <div className="mgx" ref={layout}>
            <GuideIndex current={current} onSelect={setCurrent} />
            <div className="guide-step" data-testid="guide-step">
                <div className="pn mgi">
                    <i className="mi">support_agent</i>
                    <div>
                        <b>Follow the steps in order</b>
                        <small>If you need help, ask an SR1 on TeamSpeak or Discord</small>
                    </div>
                </div>
                <div className="guide-step-top">
                    <span className="mgn">{help ? '?' : current + 1}</span>
                    <div>
                        <div className="hd" id="guide-step-title">
                            {help ? 'Troubleshooting' : step.title}
                        </div>
                        <small>{help ? 'If you cannot fix it, ask an SR1' : `Step ${current + 1} of ${guideSteps.length}`}</small>
                    </div>
                    <button type="button" className="gb" disabled={help} onClick={() => setCurrent(guideSteps.length)}>
                        <i className="mi">help_outline</i>Troubleshooting
                    </button>
                </div>
                {help ? (
                    <Troubleshooting />
                ) : (
                    <section className="guide-step-body" aria-labelledby="guide-step-title" key={step.title}>
                        <ul>
                            {step.items.map((item) => (
                                <Item text={item} key={item} />
                            ))}
                        </ul>
                        {current === 0 ? (
                            <div className="act">
                                <a className="gd" href={arma3SyncUrl}>
                                    <i className="mi">download</i>Download Arma3Sync
                                </a>
                            </div>
                        ) : null}
                        <Shots step={step} />
                    </section>
                )}
                <div className="guide-nav">
                    <button type="button" className="gb" disabled={current === 0} onClick={() => setCurrent(current - 1)}>
                        <i className="mi">arrow_back</i>Previous
                    </button>
                    <button type="button" className="gd" disabled={current >= guideSteps.length - 1 || help} onClick={() => setCurrent(current + 1)}>
                        Next<i className="mi">arrow_forward</i>
                    </button>
                </div>
            </div>
        </div>
    );
}

function PhoneGuide() {
    const [current, setCurrent] = useState(0);
    const help = current === guideSteps.length;
    const step = guideSteps[Math.min(current, guideSteps.length - 1)];
    return (
        <>
            <Select
                className="pjump"
                label="Guide step"
                value={help ? 'Troubleshooting' : step.title}
                options={[...guideSteps.map((item) => item.title), 'Troubleshooting']}
                onChange={(title) => setCurrent(title === 'Troubleshooting' ? guideSteps.length : guideSteps.findIndex((item) => item.title === title))}
            >
                <span>{help ? 'Help' : `Step ${current + 1} of ${guideSteps.length}`}</span>
                <span className="f" />
                <small>{help ? 'Troubleshooting' : step.title}</small>
                <i className="mi">expand_more</i>
            </Select>
            <div className="pprog">
                {guideSteps.map((item, index) => (
                    <i className={index === current ? 'on' : ''} key={item.title} />
                ))}
            </div>
            {help ? (
                <Troubleshooting />
            ) : (
                <section className="pn mgs">
                    <span className="mgn">{current + 1}</span>
                    <div>
                        <div className="hd">{step.title}</div>
                        <ul>
                            {step.items.map((item) => (
                                <Item text={item} key={item} />
                            ))}
                        </ul>
                        {current === 0 ? (
                            <div className="act">
                                <a className="gd" href={arma3SyncUrl}>
                                    <i className="mi">download</i>Download Arma3Sync
                                </a>
                            </div>
                        ) : null}
                    </div>
                    {step.shots.length ? <Shots step={step} captions key={step.title} /> : null}
                </section>
            )}
            <div className="pnav">
                <button type="button" className="gb" disabled={current === 0} onClick={() => setCurrent(Math.max(0, current - 1))}>
                    <i className="mi">arrow_back</i>Back
                </button>
                <button type="button" className="gd" disabled={current >= guideSteps.length - 1} onClick={() => setCurrent(Math.min(guideSteps.length - 1, current + 1))}>
                    Next<i className="mi">arrow_forward</i>
                </button>
            </div>
            {help ? null : (
                <button type="button" className="gb" onClick={() => setCurrent(guideSteps.length)}>
                    <i className="mi">help_outline</i>Troubleshooting
                </button>
            )}
        </>
    );
}

export function GuidePage() {
    const phone = usePhone();
    return <ModpackFrame>{phone ? <PhoneGuide /> : <DesktopGuide />}</ModpackFrame>;
}
