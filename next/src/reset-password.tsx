import { useState } from 'react';
import { AuthShell, useBoardWidth } from './auth-shell';
import { EmailField, PasswordField, StaySignedIn } from './auth-fields';
import { MessageDialog } from './ui/message-dialog';

export type ResetPasswordValues = { email: string; password: string; confirm: string; staySignedIn: boolean };
export type ResetPasswordProps = {
    initial?: ResetPasswordValues;
    mismatch?: string;
    failed?: boolean;
    onSubmit: (values: ResetPasswordValues) => void;
};

const empty: ResetPasswordValues = { email: '', password: '', confirm: '', staySignedIn: true };

export function ResetPassword({ initial = empty, mismatch, failed, onSubmit, width }: ResetPasswordProps & { width?: number }) {
    const [values, setValues] = useState(initial);
    const [failureOpen, setFailureOpen] = useState(true);
    const phone = useBoardWidth(width) < 600;
    const ready = !!values.email && !!values.password && values.password === values.confirm && !mismatch;
    const set = (patch: Partial<ResetPasswordValues>) => setValues({ ...values, ...patch });
    const form = <AuthShell phone={phone}><section className={phone ? 'pn stack' : 'fm stack'}><div><h1 className="ttl">Set a new password</h1><p className="lead">Enter your email and choose a new password</p></div><form className="stack" onSubmit={event => { event.preventDefault(); if (ready) onSubmit(values); }}><EmailField id="email" value={values.email} onChange={email => set({ email })} /><PasswordField id="password" label="New password" value={values.password} onChange={password => set({ password })} /><PasswordField id="confirm" label="Confirm new password" value={values.confirm} onChange={confirm => set({ confirm })} bad={!!mismatch} message={mismatch} /><StaySignedIn checked={values.staySignedIn} onChange={staySignedIn => set({ staySignedIn })} /><button type="submit" disabled={!ready} className={ready ? 'btn lg wide' : 'btn lg wide off'}>Set password and sign in</button><p className="lead" style={{ fontSize: 14, textAlign: 'center' }}><a href="/public/sign-in" className="lk">Return to sign in</a></p></form></section></AuthShell>;
    return failed ? <div className="auth-failed">{form}<MessageDialog open={failureOpen} title="That reset link is not valid" body="Reset links work once and for one hour" icon="link_off" tone="red" recoveryLabel="Send a new link" scrim interactive onClose={() => setFailureOpen(false)} onRecovery={() => { window.location.href = '/public/reset'; }} /></div> : form;
}
