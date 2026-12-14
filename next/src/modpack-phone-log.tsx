import { useState, type CSSProperties } from 'react';
import { logLines } from './modpack-log-data';
import { ModpackPhoneLayout } from './modpack-phone-layout';

export function ModpackPhoneLog({ height }: { height: number }) {
    const [autoscroll, setAutoscroll] = useState(true);
    return <ModpackPhoneLayout height={height} page="Dev builds" detail><div className="pah"><a href="/modpack/dev-builds/963" className="bk" aria-label="Back to build"><i className="mi">arrow_back</i></a><h1>#964</h1><span className="st" style={{ '--c': '#5aa0f0' } as CSSProperties}><i className="mi">autorenew</i>Running</span></div><div className="pdet"><small>Running for 3m 12s · main · SqnLdr.Hartley.J</small></div><div className="ptool"><div className="pjump" style={{ flex: 1 }}><span className="mi" style={{ color: '#5aa0f0' }}>autorenew</span><span>Build UKSF</span><small>Step 7 of 13</small><span className="f" /><i className="mi">expand_more</i></div><button type="button" className={`ib${autoscroll ? ' on' : ''}`} aria-pressed={autoscroll} onClick={() => setAutoscroll(!autoscroll)}><i className="mi" style={{ color: '#fec400' }}>vertical_align_bottom</i></button></div><div className="pn plog wide" style={{ height: 690 }}><div className="lgb">{logLines.map(([line, colour], index) => <div key={index}><i>{index + 1}</i><span style={{ color: colour }}>{line}</span></div>)}</div></div></ModpackPhoneLayout>;
}
