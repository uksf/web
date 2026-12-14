import type { CSSProperties } from 'react';
import { buildSteps } from './modpack-build-data';
import { ModpackPhoneLayout } from './modpack-phone-layout';

const color = (value: string) => ({ '--c': value }) as CSSProperties;
const durations = ['4s', '2s', '21s', '48s', '31s', '39s'];

export function ModpackPhoneBuild({ height, rc = false }: { height: number; rc?: boolean }) {
    const metadata = rc ? [['Started', '27 Oct, 13:40'], ['Running for', '1m 31s'], ['Branch', 'release'], ['Built by', 'SqnLdr.Hartley.J']] : [['Started', '26 Oct, 20:14'], ['Took', '4m 08s'], ['Branch', 'main'], ['Built by', 'SqnLdr.Hartley.J']];
    const changes = rc ? ['Typhoon HUD fix', 'Persistence save throttling'] : ['feat(persistence): save mission vehicles only after a player moves them', 'fix(typhoon): HUD units match the HMD'];
    const base = rc ? '/modpack/rc-builds/5.24.3/2' : '/modpack/dev-builds/963';
    return <ModpackPhoneLayout height={height} page={rc ? 'RC builds' : 'Dev builds'} detail><div className="pah"><a href={rc ? '/modpack/rc-builds' : '/modpack/dev-builds'} className="bk" aria-label={rc ? 'Back to RC builds' : 'Back to dev builds'}><i className="mi">arrow_back</i></a><h1>{rc ? 'RC #2' : '#963'}</h1><span className="st" style={color(rc ? '#5aa0f0' : '#6fb87a')}><i className="mi">{rc ? 'autorenew' : 'check_circle'}</i>{rc ? 'Running' : 'Success'}</span></div><div className="pnav"><button type="button" className="gb"><i className="mi">{rc ? 'stop' : 'replay'}</i>{rc ? 'Cancel build' : 'Rebuild'}</button><a href={`${base}/log`} className="gd"><i className="mi">terminal</i>Build log</a></div><div className="pn pmeta">{metadata.map(([label, value]) => <span key={label}><small>{label}</small><b>{value}</b></span>)}</div><h3>Changes</h3><ul className="mbc">{changes.map(change => <li key={change}>{change}</li>)}</ul><h3>Steps</h3><div className="pn" style={{ padding: 0 }}>{buildSteps.map(([name], index) => <a href={`${base}/log`} className="pstp" style={color(rc && index >= 6 ? index === 6 ? '#5aa0f0' : '#8a8272' : '#6fb87a')} key={name}><span className="psn">{index + 1}</span><i className="mi">{rc && index >= 6 ? index === 6 ? 'autorenew' : 'radio_button_unchecked' : 'check_circle'}</i>{name}<small>{durations[index] ?? ''}</small></a>)}</div></ModpackPhoneLayout>;
}
