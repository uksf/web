import { useState } from 'react';
import { AuthShell, useBoardWidth } from './auth-shell';
import { EmailField, PasswordField, StaySignedIn } from './auth-fields';

export type SignInValues = { email: string; password: string; staySignedIn: boolean };
export type SignInProps = { initial?: SignInValues; error?: string; onSubmit: (values: SignInValues) => void };

export function SignIn({ initial = { email: '', password: '', staySignedIn: true }, error, onSubmit, width }: SignInProps & { width?: number }) {
    const [values, setValues] = useState(initial);
    const phone = useBoardWidth(width) < 600;
    const filled = !!values.email && !!values.password;
    const set = (patch: Partial<SignInValues>) => setValues({ ...values, ...patch });
    return <AuthShell phone={phone}><section className={phone ? 'pn stack' : 'fm stack'}><div><h1 className="ttl">Sign in</h1><p className="lead">Members and applicants</p></div><form className="stack" onSubmit={event => { event.preventDefault(); if (filled) onSubmit(values); }}><EmailField id="email" value={values.email} onChange={email => set({ email })} placeholder="you@example.com" /><PasswordField id="password" label="Password" value={values.password} onChange={password => set({ password })} bad={!!error} />{error ? <div className="err uf"><i className="mi">error_outline</i>{error}</div> : null}<StaySignedIn checked={values.staySignedIn} onChange={staySignedIn => set({ staySignedIn })} trailing={<><span className="sp" /><a href="/public/reset" className="lk">Reset Password</a></>} /><button type="submit" disabled={!filled} className={filled ? 'btn lg wide' : 'btn q lg wide off'}>Sign in</button><p className="lead" style={{ fontSize: 14, textAlign: 'center' }}>New to UKSF? <a href="/apply/information">Apply to join</a></p></form></section></AuthShell>;
}
