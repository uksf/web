import { useState } from 'react';
import { guideSteps } from './modpack-guide-data';
import { ModpackPhoneLayout } from './modpack-phone-layout';
import { Select } from './ui/select';

const downloadUrl = ['https:', '', 'www.sonsofexiled.fr', 'arma3sync', ''].join('/');

export function ModpackPhoneGuide({ height }: { height: number }) {
    const [current, setCurrent] = useState(0);
    const step = guideSteps[current];
    return <ModpackPhoneLayout height={height} page="Guide"><Select className="pjump" label="Guide step" value={step.title} options={guideSteps.map(item => item.title)} onChange={title => setCurrent(guideSteps.findIndex(item => item.title === title))}><span>Step {current + 1} of 9</span><span className="f" /><small>{step.title}</small><i className="mi">expand_more</i></Select><div className="pprog">{guideSteps.map((item, index) => <i className={index === current ? 'on' : ''} key={item.title} />)}</div><div className="pn mgs"><span className="mgn">{current + 1}</span><div><div className="hd">{step.title}</div><ul>{step.items.map(item => <li key={item}>{item}</li>)}</ul>{current === 0 && <div className="act"><a className="gd" href={downloadUrl}><i className="mi">download</i>Download Arma3Sync</a></div>}</div>{step.shots.length > 0 && <div className="mgim">{step.shots.map(shot => <div className="shot" key={shot}><i className="mi">image</i>{shot}</div>)}</div>}</div><div className="pnav"><button type="button" className="gb" aria-disabled={current === 0} onClick={() => setCurrent(Math.max(0, current - 1))}><i className="mi">arrow_back</i>Back</button><button type="button" className="gd" aria-disabled={current === guideSteps.length - 1} onClick={() => setCurrent(Math.min(guideSteps.length - 1, current + 1))}>Next<i className="mi">arrow_forward</i></button></div><a className="gb" href="/modpack/guide#guide-help"><i className="mi">help_outline</i>Troubleshooting</a></ModpackPhoneLayout>;
}
