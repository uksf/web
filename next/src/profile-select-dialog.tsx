import { useState, type FormEvent } from 'react';
import { Select } from './ui/profile-select';

export function ProfileSelectDialog({ fixture, onSubmit }: { fixture: { name: string; names: string[] }; onSubmit: (name: string) => void }) {
    const [name, setName] = useState(fixture.name);
    function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); onSubmit(name); }
    return <div className="ovl"><form className="dlg c" onSubmit={submit}><span className="dic gold"><i className="mi">headset_mic</i></span><h3>Connect TeamSpeak</h3><p>Join our TeamSpeak at uk-sf.co.uk, then choose your name. We send a code to that name</p><p className="warn">Choose your own name, or the code goes to someone else</p><div className="fld"><label>TeamSpeak name</label><Select className="inp" value={name} options={fixture.names} onChange={setName} label="TeamSpeak name" /></div><div className="dbt"><a href="/profile/mine" className="btn q sm">Cancel</a><button className="btn sm" type="submit">Request Code</button></div></form></div>;
}
