import { useState } from 'react';
import { useAuth } from '../../../core/auth-context';
import { useCore } from '../../core-context';
import { applicant, derivedStep, failure, trackEvent, type ApplicantAccount } from './application-data';
import { Help, StepHead } from './application-parts';
import { DetailsForm, detailsFrom, type Details } from './details-form';

type Phase = 'editing' | 'saving' | 'syncing' | 'unsynced';

export function DetailsStep({ account }: { account: ApplicantAccount }) {
    const { api, messages } = useCore();
    const auth = useAuth();
    const [phase, setPhase] = useState<Phase>('editing');
    const sync = () => {
        setPhase('syncing');
        void auth.refresh().then(() => {
            const refreshed = auth.getSnapshot().account;
            if (refreshed && derivedStep(applicant(refreshed)) === 'details') setPhase('unsynced');
        });
    };
    const submit = (details: Details) => {
        setPhase('saving');
        api.request('POST', `/accounts/${account.id}/application`, details).then(
            () => { trackEvent(api, 'application_submitted'); sync(); },
            error => { setPhase('editing'); messages.failed(failure(error, 'Failed to submit application')); }
        );
    };
    return <div className="fc">
        <StepHead step="Step 5 of 5" next="Next: Submit" bar="90%" title="Details" />
        <DetailsForm ariaLabel="Details" initial={detailsFrom(account)} label="Submit" pending={phase !== 'editing'} spin={phase === 'saving' || phase === 'syncing'} onSubmit={submit} />
        {phase === 'unsynced' ? <div role="alert">Your application was submitted, but your account could not be refreshed <button type="button" className="btn q sm" onClick={sync}>Retry account refresh</button></div> : null}
        <Help note="You can edit the Details section after submitting" />
    </div>;
}
