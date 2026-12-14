import { useState, type FormEvent } from 'react';

export function ProfileCodeDialog({ fixture, onSubmit }: { fixture: string; onSubmit: (code: string) => void }) {
    const [code, setCode] = useState(fixture);
    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        onSubmit(code);
    }
    return <div className="ovl"><form className="dlg c" onSubmit={submit}><span className="dic gold"><i className="mi">headset_mic</i></span><h3>Connect TeamSpeak</h3><p>Paste the code from the message we sent you in TeamSpeak. It connects as soon as the code is complete</p><div className="fld"><label htmlFor="teamspeak-code">Enter confirmation code</label><input id="teamspeak-code" className="inp" value={code} onChange={event => setCode(event.target.value)} /></div><p className="sm">No message? Go back and choose your own name</p><div className="dbt"><a href="/profile/mine" className="btn q sm">Cancel</a></div></form></div>;
}
