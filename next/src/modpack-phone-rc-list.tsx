import { Fragment, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { versions } from './modpack-release-data';
import { ModpackPhoneLayout } from './modpack-phone-layout';

export function ModpackPhoneRcList({ height }: { height: number }) {
    const [open, setOpen] = useState('5.24.3');
    const toggle = (version: string) => setOpen(open === version ? '' : version);
    const onKey = (event: KeyboardEvent, version: string) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggle(version); } };
    return <ModpackPhoneLayout height={height} page="RC builds"><div className="pn" style={{ padding: 0 }}>{versions.slice(0, 9).map(([version], index) => <Fragment key={version}><div className="prow" role="button" tabIndex={0} aria-expanded={open === version} onClick={() => toggle(version)} onKeyDown={event => onKey(event, version)}><span className="t"><b>{version}</b><span className="f" /><i className="mi">{open === version ? 'expand_more' : 'chevron_right'}</i></span></div>{index === 0 && open === version && [['2', 'autorenew', '#5aa0f0'], ['1', 'check_circle', '#6fb87a']].map(([id, icon, color]) => <a href={`/modpack/rc-builds/5.24.3/${id}`} className="prow sub" style={{ '--c': color } as CSSProperties} key={id}><span className="t"><i className="mi">{icon}</i>{`RC #${id}`}<span className="f" /><i className="mi">chevron_right</i></span></a>)}</Fragment>)}</div></ModpackPhoneLayout>;
}
