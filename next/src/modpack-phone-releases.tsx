import { versions } from './modpack-release-data';
import { ModpackPhoneLayout } from './modpack-phone-layout';

export function ModpackPhoneReleases({ height }: { height: number }) {
    return <ModpackPhoneLayout height={height} page="Releases"><a className="gd" href="/modpack/releases/new" style={{ justifyContent: 'center' }}><i className="mi">add</i>New release</a><div className="pn" style={{ padding: 0 }}>{versions.map(([version, date], index) => <a href={index === 0 ? '/modpack/releases/draft' : `/modpack/releases/${version}`} className="prow" key={version}><span className="t"><b>{version}</b>{index === 0 && <span className="dr">Draft</span>}<span className="f" /><small>{index === 0 ? '' : date}</small><i className="mi">chevron_right</i></span></a>)}</div></ModpackPhoneLayout>;
}
