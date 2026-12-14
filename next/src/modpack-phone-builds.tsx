import type { CSSProperties } from 'react';
import { builds } from './modpack-build-data';
import { ModpackPhoneLayout } from './modpack-phone-layout';

export function ModpackPhoneBuilds({ height }: { height: number }) {
    return <ModpackPhoneLayout height={height} page="Dev builds"><a href="/modpack/dev-builds/new" className="gd" style={{ justifyContent: 'center' }}><i className="mi">add</i>New build</a><div className="pn" style={{ padding: 0 }}>{builds.map(([id, icon, color, title, state, date]) => <a href={`/modpack/dev-builds/${id}`} className="prow" style={{ '--c': color } as CSSProperties} key={id}><span className="t"><i className="mi">{icon}</i><b>#{id}</b><em>{title}</em></span><small><u className="bw" style={{ color: 'var(--c)' }}>{state}</u>{` · ${date}`}</small></a>)}</div></ModpackPhoneLayout>;
}
