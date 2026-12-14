import { useId, useState } from 'react';
import { useAuth } from '../../../core/auth-context';
import { useCore } from '../../core-context';
import { failure, type ApplicantAccount } from './application-data';
import { Help, StepHead } from './application-parts';

export function EmailStep({ account }: { account: ApplicantAccount }) {
    const { api, messages } = useCore();
    const auth = useAuth();
    const id = useId();
    const [code, setCode] = useState('');
    const [pending, setPending] = useState(false);
    const [resending, setResending] = useState(false);
    const [resent, setResent] = useState(false);

    const change = (value: string) => {
        setCode(value);
        const trimmed = value.trim();
        if (pending || trimmed.length !== 24) return;
        setPending(true);
        api.request('POST', '/accounts/code', { email: account.email, code: trimmed }).then(
            () => auth.refresh().finally(() => setPending(false)),
            error => {
                messages.show(failure(error, 'The confirmation code was invalid'));
                setCode('');
                setPending(false);
            }
        );
    };
    const resend = () => {
        setResending(true);
        api.request('POST', '/accounts/resend-email-code', {}).then(() => {
            messages.show('Resent email confirmation code');
            setResent(true);
            setResending(false);
        }, () => setResending(false));
    };
    const blocked = pending || resending || resent;
    return <div className="fc">
        <StepHead step="Step 3 of 5" next="Next: Communications" bar="50%" title="Email Confirmation" />
        <section className="pn frm">
            <div className="mailrow"><i className="mi">mail</i><b>{account.email}</b><span className="muted">{resent ? 'New code sent' : 'Code sent'}</span></div>
            <div className="tx"><p>Copy the confirmation code from the email and paste it below. The code is checked as soon as you paste it</p></div>
            <div className="fld"><label htmlFor={id}>Enter confirmation code <em>*</em></label><div className={code ? 'inp' : 'inp ph'}><input id={id} className="f" placeholder="Paste the code from the email" autoComplete="one-time-code" value={code} disabled={pending} onChange={event => change(event.target.value)} /></div></div>
            <div className="acts"><span className="muted">No code, or it does not work? A new code replaces the old one</span><span className="sp" /><button type="button" className={blocked ? 'btn q sm off' : 'btn q sm'} disabled={blocked} onClick={resend}>Resend Code</button></div>
        </section>
        <Help />
    </div>;
}
