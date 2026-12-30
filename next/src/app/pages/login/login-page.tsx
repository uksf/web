import { BusyButton } from '../../../ui/busy-button';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../core/auth-context';
import { isAbort } from '../../../core/auth';
import { EmailField, PasswordField, StaySignedIn } from '../../../auth-fields';
import { useCore } from '../../core-context';
import { ConfirmHost, type Confirmation } from '../application/application-dialog';
import { LoginArt } from './login-art';
import { message, SignInForm } from './sign-in-form';
import './login.css';

type Mode = 'sign-in' | 'request' | 'requested';

function RequestResetForm({ onDone, onBack }: { onDone: (email: string) => void; onBack: () => void }) {
    const { api } = useCore();
    const [email, setEmail] = useState('');
    const [error, setError] = useState('');
    const [pending, setPending] = useState(false);
    const busy = useRef(false);
    const ready = !!email && !pending;
    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (!email || busy.current) return;
        busy.current = true;
        setPending(true);
        api.request('POST', '/auth/passwordReset', { email }).then(() => onDone(email), failure => {
            busy.current = false;
            setPending(false);
            setError(message(failure, 'Password reset request failed'));
        });
    };
    return <form className="stack" onSubmit={submit} aria-label="Reset your password">
        <div><h1 className="ttl">Reset your password</h1><p className="lead">We will email you a link to set a new password</p></div>
        <EmailField id="email" value={email} onChange={setEmail} />
        {error ? <div className="err" role="alert"><i className="mi">error_outline</i>{error}</div> : null}
        <BusyButton busy={pending} type="submit" disabled={!ready} className={email ? 'btn lg wide' : 'btn q lg wide off'}>Send reset link</BusyButton>
        <p className="lead small"><button type="button" className="lk" onClick={onBack}>Return to sign in</button></p>
    </form>;
}

const invalidLinkDialog = (onNewLink: () => void): Confirmation => ({
    title: 'That reset link is not valid', body: 'Reset links work once and for 30 minutes', icon: 'link_off', tone: 'red',
    cancelLabel: 'Close', confirmLabel: 'Send a new link', onConfirm: onNewLink
});

function SetPasswordForm({ code, onNewLink }: { code: string; onNewLink: () => void }) {
    const auth = useAuth();
    const navigate = useNavigate();
    const [values, setValues] = useState({ email: '', password: '', confirm: '', stay: true });
    const [error, setError] = useState('');
    const [invalidLink, setInvalidLink] = useState(false);
    const [pending, setPending] = useState(false);
    const busy = useRef(false);
    const turn = useRef(new AbortController());
    useEffect(() => () => turn.current.abort(), []);
    const mismatch = !!values.confirm && values.password !== values.confirm;
    const filled = !!values.email && !!values.password && !mismatch && !!values.confirm;
    const ready = filled && !pending;
    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (!filled || busy.current) return;
        busy.current = true;
        setPending(true);
        const signal = turn.current.signal;
        auth.resetPassword(code, values.email, values.password, values.stay, signal).then(() => {
            navigate('/home');
        }, failure => {
            if (isAbort(failure) || signal.aborted) return;
            const text = message(failure, 'Password reset failed');
            if (text.includes('Invalid code')) setInvalidLink(true);
            else setError(text);
        }).finally(() => { busy.current = false; setPending(false); });
    };
    return <form className="stack" onSubmit={submit} aria-label="Set a new password">
        <div><h1 className="ttl">Set a new password</h1><p className="lead">Enter your email and choose a new password</p></div>
        <EmailField id="email" value={values.email} onChange={email => setValues({ ...values, email })} />
        <PasswordField id="password" label="New password" value={values.password} onChange={password => setValues({ ...values, password })} />
        <PasswordField id="confirm" label="Confirm new password" value={values.confirm} onChange={confirm => setValues({ ...values, confirm })} bad={mismatch} message={mismatch ? 'Passwords are not the same' : undefined} />
        {error ? <div className="err" role="alert"><i className="mi">error_outline</i>{error}</div> : null}
        <StaySignedIn checked={values.stay} onChange={stay => setValues({ ...values, stay })} />
        <BusyButton busy={pending} type="submit" disabled={!ready} className={filled ? 'btn lg wide' : 'btn lg wide off'}>Set password and sign in</BusyButton>
        <p className="lead small"><Link className="lk" to="/login">Return to sign in</Link></p>
        <ConfirmHost confirmation={invalidLink ? invalidLinkDialog(onNewLink) : null} onClose={() => setInvalidLink(false)} />
    </form>;
}

function ResetRequested({ email, onBack }: { email: string; onBack: () => void }) {
    return <div className="stack">
        <div><h1 className="ttl">Check your email</h1></div>
        <p className="lead">If an account exists for <b>{email}</b>, we have sent it a link to reset your password</p>
        <p className="lead small start">Not there after a few minutes? Check your spam folder</p>
        <button type="button" className="btn q lg wide" onClick={onBack}>Return to sign in</button>
    </div>;
}

export function LoginPage() {
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const [mode, setMode] = useState<Mode>('sign-in');
    const [email, setEmail] = useState('');
    const code = params.get('reset');
    const requested = (value: string) => { setEmail(value); setMode('requested'); };
    const form = code ? <SetPasswordForm code={code} onNewLink={() => { setMode('request'); navigate('/login', { replace: true }); }} />
        : mode === 'request' ? <RequestResetForm onDone={requested} onBack={() => setMode('sign-in')} />
            : mode === 'requested' ? <ResetRequested email={email} onBack={() => setMode('sign-in')} />
                : <SignInForm onReset={() => setMode('request')} />;
    return <div className="app-login-page"><section className="app-login">{form}</section><LoginArt /></div>;
}
