import { useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthState } from '../../../core/auth-context';
import { useCore } from '../../core-context';
import { useScrollToTop } from '../../shell/scroll-page';
import { applicant, derivedStep, nextPlatform, trackEvent, type Step } from './application-data';
import { ConfirmHost, type Confirmation } from './application-dialog';
import { CommunicationsStep, useConnectReturn } from './communications-step';
import { DetailsStep } from './details-step';
import { EmailStep } from './email-step';
import { IdentityStep } from './identity-step';
import { InformationStep } from './information-step';
import { ResultStep } from './result-step';
import '../../../ui/apply.css';
import '../../../ui/select.css';
import '../../../ui/states.css';
import './application.css';

function useStepEvents(step: Step) {
    const { api } = useCore();
    const previous = useRef(step);
    useEffect(() => {
        if (previous.current === 'email' && step !== 'email') trackEvent(api, 'email_confirmed');
        if (previous.current === 'communications' && step === 'details') trackEvent(api, 'comms_linked');
        previous.current = step;
    }, [api, step]);
}

export function ApplicationPage() {
    const { account, permissions } = useAuthState();
    const [guestStep, setGuestStep] = useState<'information' | 'identity'>('information');
    const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
    const pending = useConnectReturn(setConfirmation);
    const current = account ? applicant(account) : null;
    const step: Step = current ? derivedStep(current) : guestStep;
    useStepEvents(step);
    useScrollToTop(current ? `${step} ${nextPlatform(current)}` : step);
    if (current && step === 'result' && permissions.includes('RECRUITER')) return <Navigate to={`/recruitment/${current.id}`} replace />;
    return <div className="apply app-apply" data-testid="application" data-step={step}>
        {step === 'information' ? <InformationStep onNext={() => setGuestStep('identity')} />
            : step === 'identity' ? <IdentityStep onPrevious={() => setGuestStep('information')} />
                : !current ? null
                    : step === 'email' ? <EmailStep account={current} />
                        : step === 'communications' ? <CommunicationsStep account={current} pending={pending} setConfirmation={setConfirmation} />
                            : step === 'details' ? <DetailsStep account={current} />
                                : <ResultStep account={current} />}
        <ConfirmHost confirmation={confirmation} onClose={() => setConfirmation(null)} />
    </div>;
}
