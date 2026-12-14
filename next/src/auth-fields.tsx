import { useState } from 'react';

export function EmailField({ id, value, onChange, placeholder, autoComplete }: { id: string; value: string; onChange: (value: string) => void; placeholder?: string; autoComplete?: string }) {
    return <div className="fld"><label htmlFor={id}>Email Address <em>*</em></label><div className={value ? 'inp' : 'inp ph'}><input id={id} className="f" type="email" placeholder={placeholder} autoComplete={autoComplete} value={value} onChange={event => onChange(event.target.value)} required /></div></div>;
}

export function PasswordField({ id, label, value, onChange, bad, message, autoComplete }: { id: string; label: string; value: string; onChange: (value: string) => void; bad?: boolean; message?: string; autoComplete?: string }) {
    const [visible, setVisible] = useState(false);
    return <div className="fld"><label htmlFor={id}>{label} <em>*</em></label><div className={bad ? 'inp bad' : 'inp'} onClick={event => event.currentTarget.querySelector('input')?.focus()}><input id={id} className="f" type={visible ? 'text' : 'password'} style={value ? undefined : { height: 0 }} autoComplete={autoComplete} value={value} onChange={event => onChange(event.target.value)} required aria-invalid={bad || undefined} /><button type="button" className="mi" onClick={() => setVisible(!visible)} aria-label={visible ? 'Hide password' : 'Show password'}>visibility</button></div>{message ? <span className="fe">{message}</span> : null}</div>;
}

export function StaySignedIn({ checked, onChange, trailing }: { checked: boolean; onChange: (value: boolean) => void; trailing?: React.ReactNode }) {
    return <div className="acts"><span className="chk" role="checkbox" aria-checked={checked} tabIndex={0} onClick={() => onChange(!checked)} onKeyDown={event => { if (event.key === ' ') { event.preventDefault(); onChange(!checked); } }}><span className={checked ? 'bx on' : 'bx'} />Stay signed in</span>{trailing}</div>;
}
