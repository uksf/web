import { useState } from 'react';
import { useAuth } from '../../../core/auth-context';
import { useCore } from '../../core-context';
import { failure, trackEvent, type ApplicantAccount } from './application-data';
import { Help, StepHead } from './application-parts';
import { DetailsForm, detailsFrom, type Details } from './details-form';

export function DetailsStep({ account }: { account: ApplicantAccount }) {
    const { api, messages } = useCore();
    const auth = useAuth();
    const [pending, setPending] = useState(false);
    const submit = (details: Details) => {
        setPending(true);
        api.request('POST', `/accounts/${account.id}/application`, details).then(
            () => auth.refresh().then(() => trackEvent(api, 'application_submitted')).finally(() => setPending(false)),
            error => { setPending(false); messages.show(failure(error, 'Failed to submit application')); }
        );
    };
    return <div className="fc">
        <StepHead step="Step 5 of 5" next="Next: Submit" bar="90%" title="Details" />
        <DetailsForm ariaLabel="Details" initial={detailsFrom(account)} label="Submit" pending={pending} onSubmit={submit} />
        <Help note="You can edit the Details section after submitting" />
    </div>;
}
