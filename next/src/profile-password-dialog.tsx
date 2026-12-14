import { useState, type FormEvent } from 'react';

type Passwords = { current: string; next: string; confirmation: string };
export function ProfilePasswordDialog({ fixture, onSubmit }: { fixture: Passwords; onSubmit: (passwords: Passwords) => void }) {
    const [passwords, setPasswords] = useState(fixture);
    const [visible, setVisible] = useState<string[]>([]);
    function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); onSubmit(passwords); }
    return <div className="ovl"><form className="dlg c" onSubmit={submit}><span className="dic gold"><i className="mi">lock</i></span><h3>Change password</h3>{([['current','Current password'],['next','New password'],['confirmation','Confirm new password']] as const).map(([key,label]) => <div className="fld" key={key}><label htmlFor={key}>{label}</label><div className="inp pwi"><input id={key} aria-label={label} type={visible.includes(key) ? 'text' : 'password'} value={passwords[key]} onChange={event => setPasswords(current => ({ ...current, [key]: event.target.value }))} /><button type="button" className="mi pw" aria-label={`Show ${label.toLowerCase()}`} onClick={() => setVisible(current => current.includes(key) ? current.filter(item => item !== key) : [...current,key])}>visibility</button></div>{key === 'confirmation' && passwords.next === passwords.confirmation && <small className="okm"><i className="mi">check</i>The passwords match</small>}</div>)}<div className="dbt"><a href="/profile/mine" className="btn q sm">Cancel</a><button className="btn sm" type="submit">Change password</button></div></form></div>;
}
