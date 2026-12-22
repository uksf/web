import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Button } from '../../ui/button';
import { useAuthState } from '../../core/auth-context';
import { useCore } from '../core-context';
import './feedback-trigger.css';

const Capture = lazy(() => import('./feedback-capture').then(module => ({ default: module.FeedbackCapture })));

export function FeedbackTrigger() {
    const { account } = useAuthState();
    const { api } = useCore();
    const trigger = useRef<HTMLSpanElement>(null);
    const [allowed, setAllowed] = useState(false);
    const [open, setOpen] = useState(false);

    useEffect(() => {
        if (!account) {
            setAllowed(false);
            setOpen(false);
            return;
        }
        let live = true;
        api.request<{ allowed: boolean }>('GET', '/feedback-captures/allowed', undefined, { handleForbidden: false })
            .then(body => { if (live) setAllowed(body.allowed === true); })
            .catch(() => { if (live) setAllowed(false); });
        return () => { live = false; };
    }, [account, api]);

    useEffect(() => {
        if (!allowed) return;
        void import('./feedback-errors').then(module => module.installFeedbackErrors());
    }, [allowed]);

    const wasOpen = useRef(false);
    useEffect(() => {
        if (wasOpen.current && !open) trigger.current?.querySelector('button')?.focus();
        wasOpen.current = open;
    }, [open]);

    if (!allowed) return null;
    return (
        <>
            <span className="feedback-trigger" ref={trigger} data-testid="feedback-trigger" onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()}>
                <Button type="button" onClick={() => setOpen(true)}>Feedback</Button>
            </span>
            {open ? (
                <Suspense fallback={null}>
                    <Capture onClose={() => setOpen(false)} />
                </Suspense>
            ) : null}
        </>
    );
}
