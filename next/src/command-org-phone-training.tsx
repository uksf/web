import { Fragment } from 'react';
import training from './command-org-training-fixture.json';

export function CommandOrgPhoneTraining() {
    return <div className="r7"><a className="gd" href="/command/phone/training/add"><i className="mi">add</i>Add training</a><div className="pn r7l">{training.map(group => <Fragment key={group.name}><div className="r7g">{group.name}</div>{group.rows.map(([name, abbreviation, , count]) => {
        const children = <><span><b>{name}</b><span className="ab">{`${abbreviation}${count ? ` · ${count} ${count === 1 ? 'member' : 'members'}` : ''}`}</span></span><i className="mi">chevron_right</i></>;
        return name === 'Sniper Qualified' ? <a key={name} className="r7r" href="/command/phone/training/sniper">{children}</a> : <div key={name} className="r7r">{children}</div>;
    })}</Fragment>)}</div></div>;
}
