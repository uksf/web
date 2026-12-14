import { useState } from 'react';

export function CommandOrgPhoneRoleEditor({ creating = false, onSubmit }: { creating?: boolean; onSubmit: (name: string) => void }) {
    const initial = creating ? '' : 'Combat Medic';
    const [name, setName] = useState(initial);
    const changed = creating ? Boolean(name.trim()) : name !== initial;
    return <div className="o6f"><div className="o6h"><a className="ib" href="/command/phone/roles"><i className="mi">arrow_back</i></a>{creating ? 'New role' : 'Role'}</div><div className="o6b" style={{ overflow: 'auto' }}><div className="u7q"><div className="u7p"><div className="r7h"><b>{creating ? 'New role' : 'Combat Medic'}</b>{!creating && <small>1 member</small>}</div><div style={{ marginTop: 16 }}><div className="u7g" style={{ gridTemplateColumns: '1fr' }}><div className="cf"><label htmlFor="phone-role-name">Role name</label><div className="inp2"><input id="phone-role-name" className={creating && !name ? 'ph' : 'val'} value={name} placeholder={creating ? 'Required' : undefined} onChange={event => setName(event.target.value)} /></div></div></div></div></div>{!creating && <div style={{ marginTop: 18 }}><a className="gx" href="/command/roles/delete"><i className="mi">delete_outline</i>Delete role</a></div>}</div></div><div className="o6t"><button type="button" className={`gd wide${changed ? '' : ' off'}`} disabled={!changed} onClick={() => onSubmit(name)}>{creating ? 'Add role' : 'Save'}</button><a className="gb wide" href="/command/phone/roles">Cancel</a></div></div>;
}
