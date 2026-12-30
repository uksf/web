import { BusyButton } from '../../../ui/busy-button';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAuth } from '../../../core/auth-context';
import { isAbort } from '../../../core/auth';
import { createPasskey, isPasskeyCancelled, rememberDevicePasskey } from '../../../core/passkey';
import { useCore } from '../../core-context';
import { failure, trackEvent } from './application-data';
import { Help, Panel, StepHead, TextField } from './application-parts';
import { DobField, NationField } from './identity-fields';
import { displayName, dobError, emailError, nameOnly, passwordError } from './identity-rules';

const passkeysSupported = () => typeof window.PublicKeyCredential === 'function';

function useEmailTaken(email: string): { taken: boolean; validating: boolean } {
    const { api } = useCore();
    const [state, setState] = useState({ taken: false, validating: false });
    useEffect(() => {
        if (!email) { setState({ taken: false, validating: false }); return; }
        let live = true;
        setState(current => ({ ...current, validating: true }));
        const timer = setTimeout(() => {
            api.request<boolean>('GET', `/accounts/exists?check=${encodeURIComponent(email)}`).then(
                taken => { if (live) setState({ taken, validating: false }); },
                () => { if (live) setState({ taken: false, validating: false }); }
            );
        }, 500);
        return () => { live = false; clearTimeout(timer); };
    }, [api, email]);
    return state;
}

export function IdentityStep({ onPrevious }: { onPrevious: () => void }) {
    const { api, messages } = useCore();
    const auth = useAuth();
    const [usePasskey, setUsePasskey] = useState(passkeysSupported);
    const [values, setValues] = useState({ honeypot: '', email: '', password: '', confirm: '', firstName: '', lastName: '', nation: '' });
    const [dob, setDob] = useState({ day: '', month: '', year: '' });
    const [touched, setTouched] = useState<Record<string, boolean>>({});
    const [pending, setPending] = useState(false);
    const busy = useRef(false);
    const { taken, validating } = useEmailTaken(values.honeypot ? '' : values.email);
    const set = (key: keyof typeof values) => (value: string) => { setValues(current => ({ ...current, [key]: value })); setTouched(current => ({ ...current, [key]: true })); };

    const errors = {
        email: emailError(values.email, taken),
        password: usePasskey ? '' : passwordError(values.password),
        confirm: !usePasskey && values.password !== values.confirm ? 'Passwords must match' : '',
        firstName: values.firstName ? '' : 'First name is required',
        lastName: values.lastName ? '' : 'Last name is required',
        dob: dob.day && dob.month && dob.year ? dobError(dob) : 'Date of Birth is required',
        nation: values.nation ? '' : 'Nation is required'
    };
    const shown = (key: keyof typeof errors) => touched[key] ? errors[key] : '';
    const valid = Object.values(errors).every(error => !error);

    const turn = useRef(new AbortController());
    useEffect(() => () => turn.current.abort(), []);
    const submit = async (event: FormEvent) => {
        event.preventDefault();
        if (values.honeypot || busy.current || !valid || validating) return;
        busy.current = true;
        setPending(true);
        const body = { email: values.email, firstName: values.firstName, lastName: values.lastName, dobYear: dob.year, dobMonth: dob.month, dobDay: dob.day, nation: values.nation };
        const signal = turn.current.signal;
        try {
            if (usePasskey) {
                let passkey;
                try {
                    passkey = await createPasskey(api, '/accounts/create/passkey/options', { email: body.email, firstName: body.firstName, lastName: body.lastName });
                } catch (error) {
                    if (!isPasskeyCancelled(error)) messages.failed(failure(error, 'Passkey creation failed'));
                    return;
                }
                if (signal.aborted) return;
                await auth.signup({ ...body, passkey }, signal);
                rememberDevicePasskey();
            } else {
                await auth.signup({ ...body, password: values.password }, signal);
            }
            trackEvent(api, 'account_created');
        } catch (error) {
            if (!isAbort(error) && !signal.aborted) messages.failed(failure(error, 'Account creation failed'));
        } finally {
            busy.current = false;
            setPending(false);
        }
    };

    const ready = valid && !validating && !pending;
    return <form className="fc" onSubmit={event => void submit(event)} aria-label="Identity" noValidate>
        <StepHead step="Step 2 of 5" next="Next: Email Confirmation" bar="30%" title="Identity" />
        <input type="text" className="app-honeypot" name="formName" tabIndex={-1} autoComplete="off" aria-hidden="true" value={values.honeypot} onChange={event => setValues({ ...values, honeypot: event.target.value })} />
        <Panel title="How you sign in">
            <TextField label="Email" type="email" required autoComplete="username" value={values.email} onChange={set('email')} error={touched.email ? errors.email : ''} />
            {usePasskey ? <>
                <div className="pk"><i className="mi">key</i><div><b>Passkey</b><span>You will sign in with a passkey. Your device or password manager keeps it, so there is no password to remember</span></div></div>
                <button type="button" className="lk" onClick={() => setUsePasskey(false)}>Use a password instead</button>
            </> : <>
                <TextField label="Password (min 12 chars)" type="password" required autoComplete="new-password" value={values.password} onChange={set('password')} error={shown('password')} />
                <TextField label="Confirm Password" type="password" autoComplete="new-password" value={values.confirm} onChange={set('confirm')} error={shown('confirm')} />
                {passkeysSupported() ? <button type="button" className="lk" onClick={() => setUsePasskey(true)}>Use a passkey instead</button> : null}
            </>}
        </Panel>
        <Panel title="Your name">
            <div className="tx"><p>This name will be used in-game, on TeamSpeak, and on Discord</p><p>If you do not wish to use your real name, you may use a realistic fake name (for example, Barry Miller)</p></div>
            <div className="row2">
                <TextField label="First name" required autoComplete="given-name" value={values.firstName} onChange={value => set('firstName')(nameOnly(value))} error={shown('firstName')} />
                <TextField label="Last name" required autoComplete="family-name" value={values.lastName} onChange={value => set('lastName')(nameOnly(value))} error={shown('lastName')} />
            </div>
            <div className={values.firstName && values.lastName ? 'dn2' : 'dn2 blank'}>Your name will be displayed as: <b>{displayName(values.firstName, values.lastName)}</b></div>
        </Panel>
        <Panel title="About you">
            <DobField value={dob} onChange={value => { setDob(value); if (value.day && value.month && value.year) setTouched(current => ({ ...current, dob: true })); }} error={shown('dob')} />
            <NationField value={values.nation} onChange={set('nation')} />
        </Panel>
        <div className="nav2"><button type="button" className="btn q" disabled={pending} onClick={onPrevious}>Previous</button><span className="sp" /><BusyButton busy={pending} type="submit" className={ready ? 'btn' : 'btn off'} disabled={!ready}>Next</BusyButton></div>
        <Help />
    </form>;
}
