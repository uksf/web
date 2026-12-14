import { useState } from 'react';
import { AuthShell, useBoardWidth } from './auth-shell';
import { EmailField } from './auth-fields';

export type RequestResetProps = { email?: string; onSubmit: (email: string) => void };

export function RequestReset({ email = '', onSubmit, width }: RequestResetProps & { width?: number }) {
    const [value, setValue] = useState(email);
    const phone = useBoardWidth(width) < 600;
    return <AuthShell phone={phone}><section className={phone ? 'pn stack' : 'fm stack'}><div><h1 className="ttl">Reset your password</h1><p className="lead">We will email you a link to set a new password</p></div><form className="stack" onSubmit={event => { event.preventDefault(); if (value) onSubmit(value); }}><EmailField id="email" value={value} onChange={setValue} /><button type="submit" disabled={!value} className={value ? 'btn lg wide' : 'btn q lg wide off'}>Send reset link</button><p className="lead" style={{ fontSize: 14, textAlign: 'center' }}><a href="/public/sign-in" className="lk">Return to sign in</a></p></form></section></AuthShell>;
}
