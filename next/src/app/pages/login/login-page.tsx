import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../core/auth-context';
import { EmailField, PasswordField, StaySignedIn } from '../../../auth-fields';
import { useCore } from '../../core-context';
import { LoginArt } from './login-art';
import { message, SignInForm } from './sign-in-form';
import './login.css';

type Mode = 'sign-in' | 'request' | 'requested';

function RequestResetForm({ onDone, onBack }: { onDone: (email: string) => void; onBack: () => void }) {
    const { api } = useCore();
    const [email, setEmail] = useState('');
    const [error, setError] = useState('');
    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (!email) return;
        api.request('POST', '/auth/passwordReset', { email }).then(() => onDone(email), failure => setError(message(failure, 'Password reset request failed')));
    };
    return <form className="stack" onSubmit={submit} aria-label="Reset your password">
        <div><h1 className="ttl">Reset your password</h1><p className="lead">We will email you a link to set a new password</p></div>
        <EmailField id="email" value={email} onChange={setEmail} />
        {error ? <div className="err" role="alert"><i className="mi">error_outline</i>{error}</div> : null}
        <button type="submit" disabled={!email} className={email ? 'btn lg wide' : 'btn q lg wide off'}>Send reset link</button>
        <p className="lead small"><button type="button" className="lk" onClick={onBack}>Return to sign in</button></p>
    </form>;
}

function SetPasswordForm({ code }: { code: string }) {
    const auth = useAuth();
    const navigate = useNavigate();
    const [values, setValues] = useState({ email: '', password: '', confirm: '', stay: true });
    const [error, setError] = useState('');
    const mismatch = !!values.confirm && values.password !== values.confirm;
    const ready = !!values.email && !!values.password && !mismatch && !!values.confirm;
    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (!ready) return;
        auth.resetPassword(code, values.email, values.password, values.stay).then(() => auth.refresh()).then(() => navigate('/home'), failure => setError(message(failure, 'Password reset failed')));
    };
    return <form className="stack" onSubmit={submit} aria-label="Set a new password">
        <div><h1 className="ttl">Set a new password</h1><p className="lead">Enter your email and choose a new password</p></div>
        <EmailField id="email" value={values.email} onChange={email => setValues({ ...values, email })} />
        <PasswordField id="password" label="New password" value={values.password} onChange={password => setValues({ ...values, password })} />
        <PasswordField id="confirm" label="Confirm new password" value={values.confirm} onChange={confirm => setValues({ ...values, confirm })} bad={mismatch} message={mismatch ? 'Passwords are not the same' : undefined} />
        {error ? <div className="err" role="alert"><i className="mi">error_outline</i>{error}</div> : null}
        <StaySignedIn checked={values.stay} onChange={stay => setValues({ ...values, stay })} />
        <button type="submit" disabled={!ready} className={ready ? 'btn lg wide' : 'btn lg wide off'}>Set password and sign in</button>
        <p className="lead small"><Link className="lk" to="/login">Return to sign in</Link></p>
    </form>;
}

export function LoginPage() {
    const [params] = useSearchParams();
    const [mode, setMode] = useState<Mode>('sign-in');
    const [email, setEmail] = useState('');
    const code = params.get('reset');
    return <div className="app-login-page"><section className="app-login">
        {code ? <SetPasswordForm code={code} />
            : mode === 'request' ? <RequestResetForm onDone={value => { setEmail(value); setMode('requested'); }} onBack={() => setMode('sign-in')} />
                : mode === 'requested' ? <div className="stack"><div><h1 className="ttl">Check your email</h1></div><p className="lead">If an account exists for <b>{email}</b>, we have sent it a link to reset your password</p><p className="lead small start">Not there after a few minutes? Check your spam folder</p><button type="button" className="btn q lg wide" onClick={() => setMode('sign-in')}>Return to sign in</button></div>
                    : <SignInForm onReset={() => setMode('request')} />}
    </section><LoginArt /></div>;
}
