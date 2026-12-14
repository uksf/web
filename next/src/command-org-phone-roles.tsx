import { roles } from './command-org-roles';

export function CommandOrgPhoneRoles() {
    return <div className="r7"><a className="gd" href="/command/phone/roles/add"><i className="mi">add</i>Add role</a><div className="pn r7l">{roles.map(([name, count]) => {
        const children = <><span><b>{name}</b>{count > 0 && <span className="ab">{count} {count === 1 ? 'member' : 'members'}</span>}</span><i className="mi">chevron_right</i></>;
        return name === 'Combat Medic' ? <a key={name} className="r7r" href="/command/phone/roles/combat-medic">{children}</a> : <div key={name} className="r7r">{children}</div>;
    })}</div></div>;
}
