import { BusyButton } from '../../../ui/busy-button';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../core/auth-context';
import { isAbort, type PasskeyCredential } from '../../../core/auth';
import { conditionalMediationAvailable, forgetDevicePasskey, getPasskeyAssertion, isPasskeyCancelled, openingPrompt, rememberDevicePasskey, signalUnknownCredential, type PasskeyPrompt, upgradeAfterPasswordSignIn } from '../../../core/passkey';
import { takeRedirect } from '../../../core/routes';
import { EmailField, PasswordField, StaySignedIn } from '../../../auth-fields';
import { useCore } from '../../core-context';

export function message(error: unknown, fallback: string): string {
    return (error as { error?: string })?.error || fallback;
}

type Method = 'password' | 'passkey';
type Failure = { error?: string; statusCode?: number };

const clientError = (failure: Failure) => (failure?.statusCode ?? 0) >= 400 && (failure?.statusCode ?? 0) < 500;

export function SignInForm({ onReset }: { onReset: () => void }) {
    const auth = useAuth();
    const { api } = useCore();
    const navigate = useNavigate();
    const signedOut = useLocation().state === 'signed-out';
    const [values, setValues] = useState({ name: '', email: '', password: '', stay: true });
    const [method, setMethod] = useState<Method | null>(null);
    const pending = !!method;
    const [error, setError] = useState('');
    const [passwordRejected, setPasswordRejected] = useState(false);
    const busy = useRef(false);
    const stay = useRef(values.stay);
    const autofill = useRef<AbortController | null>(null);
    const lifetime = useRef<AbortController | null>(null);
    stay.current = values.stay;

    const finish = () => navigate(takeRedirect(window.localStorage) ?? '/home');
    const idle = () => { busy.current = false; setMethod(null); };
    const fail = (text: string) => { idle(); setError(text); };
    const start = (next: Method) => { autofill.current?.abort(); busy.current = true; setMethod(next); setError(''); setPasswordRejected(false); };

    const completePasskey = (passkey: PasskeyCredential) => auth.loginWithPasskey(passkey, stay.current, lifetime.current?.signal).then(() => {
        rememberDevicePasskey();
        finish();
    }, (failure: Failure) => {
        if (isAbort(failure) || lifetime.current?.signal.aborted) { idle(); return; }
        if (failure?.statusCode === 404) {
            forgetDevicePasskey();
            signalUnknownCredential(passkey.credential['id'] as string);
        }
        passkeyFailed(failure);
        void offerAutofill();
    }).finally(() => { if (lifetime.current?.signal.aborted) idle(); });
    const passkeyFailed = (failure: unknown) => {
        busy.current = false;
        setMethod(null);
        if (!isPasskeyCancelled(failure)) setError(message(failure, 'Passkey sign-in failed'));
    };
    const offerAutofill = () => offer('conditional');
    const offer = async (prompt: PasskeyPrompt): Promise<void> => {
        const life = lifetime.current;
        if (!life || life.signal.aborted) return;
        if ((prompt === 'conditional' && !(await conditionalMediationAvailable())) || busy.current || life.signal.aborted) return;
        autofill.current?.abort();
        const request = new AbortController();
        autofill.current = request;
        try {
            const passkey = await getPasskeyAssertion(api, navigator.credentials, prompt, request.signal);
            if (request.signal.aborted || busy.current) return;
            start('passkey');
            await completePasskey(passkey);
        } catch {
            if (!request.signal.aborted && prompt !== 'conditional') void offerAutofill();
        }
    };

    useEffect(() => {
        const life = new AbortController();
        lifetime.current = life;
        void (signedOut ? offerAutofill() : openingPrompt().then(offer));
        return () => { life.abort(); autofill.current?.abort(); };
    }, []);

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (values.name || !values.email || !values.password || busy.current) return;
        start('password');
        const signal = lifetime.current?.signal;
        auth.login(values.email, values.password, values.stay, signal).then(() => {
            void upgradeAfterPasswordSignIn(api);
            return finish();
        }, (failure: Failure) => {
            if (isAbort(failure) || signal?.aborted) { idle(); return; }
            fail(message(failure, 'Sign-in failed'));
            setPasswordRejected(clientError(failure));
            void offerAutofill();
        }).finally(() => { if (signal?.aborted) idle(); });
    };
    const passkey = async () => {
        if (busy.current) return;
        start('passkey');
        const life = lifetime.current;
        try {
            const credential = await getPasskeyAssertion(api, navigator.credentials, 'modal', life?.signal);
            if (life?.signal.aborted) { idle(); return; }
            await completePasskey(credential);
        } catch (failure) {
            if (life?.signal.aborted) { idle(); return; }
            passkeyFailed(failure);
            void offerAutofill();
        }
    };
    const filled = !!values.email && !!values.password;
    return <form className="stack" onSubmit={submit} aria-label="Sign in">
        <div><h1 className="ttl">Sign in</h1><p className="lead">Members and applicants</p></div>
        <input
            type="text" className="app-honeypot" name="formName" tabIndex={-1} autoComplete="off" aria-hidden="true"
            data-bwignore="" data-1p-ignore="" data-lpignore="true"
            value={values.name} onChange={event => setValues({ ...values, name: event.target.value })}
        />
        <EmailField id="email" value={values.email} onChange={email => setValues({ ...values, email })} placeholder="you@example.com" autoComplete="username webauthn" />
        <PasswordField id="password" label="Password" value={values.password} onChange={password => setValues({ ...values, password })} bad={passwordRejected} autoComplete="current-password" />
        {error ? <div className="err" role="alert"><i className="mi">error_outline</i>{error}</div> : null}
        <StaySignedIn checked={values.stay} onChange={value => setValues({ ...values, stay: value })} trailing={<><span className="sp" /><button type="button" className="lk" onClick={onReset}>Reset Password</button></>} />
        <BusyButton busy={pending} spin={method === 'password'} type="submit" disabled={!filled} className={filled ? 'btn lg wide' : 'btn q lg wide off'}>Sign in</BusyButton>
        {typeof window.PublicKeyCredential === 'function' ? <BusyButton busy={pending} spin={method === 'passkey'} type="button" className="btn q lg wide" onClick={() => void passkey()}><i className="mi">key</i>Sign in with a passkey</BusyButton> : null}
        <p className="lead small">New to UKSF? <Link to="/application">Apply to join</Link></p>
    </form>;
}
