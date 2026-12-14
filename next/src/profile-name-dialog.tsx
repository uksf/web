import { useState, type FormEvent } from 'react';

export type ProfileName = { firstName: string; lastName: string; rank: string };
export const profileNameFixture: ProfileName = { firstName: 'James', lastName: 'Harley', rank: 'SqnLdr' };

export function ProfileNameDialog({ fixture, onSubmit }: { fixture: ProfileName; onSubmit: (name: ProfileName) => void }) {
    const [firstName, setFirstName] = useState(fixture.firstName);
    const [lastName, setLastName] = useState(fixture.lastName);
    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        onSubmit({ ...fixture, firstName, lastName });
    }
    return <div className="ovl"><form className="dlg c" onSubmit={submit}><span className="dic gold"><i className="mi">badge</i></span><h3>Change name</h3><div className="fr"><div className="fld"><label htmlFor="first-name">First name</label><input id="first-name" className="inp" value={firstName} onChange={event => setFirstName(event.target.value)} /></div><div className="fld"><label htmlFor="last-name">Last name</label><input id="last-name" className="inp" value={lastName} onChange={event => setLastName(event.target.value)} /></div></div><p>Your new name will be <b>{`${fixture.rank}.${lastName}.${firstName.slice(0,1)}`}</b></p><div className="dbt"><a href="/profile/mine" className="btn q sm">Cancel</a><button className="btn sm" type="submit">Change name</button></div></form></div>;
}
