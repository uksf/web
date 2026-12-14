import { Fragment } from 'react';
import { releaseNotes } from './modpack-release-data';
import { ModpackPhoneLayout } from './modpack-phone-layout';

export function ModpackPhoneRelease({ height }: { height: number }) {
    return <ModpackPhoneLayout height={height} page="Releases" detail><div className="pah"><a href="/modpack/releases" className="bk" aria-label="Back to releases"><i className="mi">arrow_back</i></a><h1>5.24.2</h1></div><div className="pdet"><small>Released 24 Oct 2026</small></div><button type="button" className="gb" style={{ justifyContent: 'center' }}><i className="mi">download</i>Data export<i className="mi">arrow_drop_down</i></button><div className="pn" style={{ padding: 0 }}><div className="mrc">{releaseNotes.map(([heading, items]) => <Fragment key={heading}><h4>{heading}</h4><ul>{items.map(item => <li key={item}>{item}</li>)}</ul></Fragment>)}</div></div></ModpackPhoneLayout>;
}
