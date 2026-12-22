import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Button } from '../../ui/button';
import type { Account } from '../../core/auth';
import { useAuthState } from '../../core/auth-context';
import { useCore } from '../core-context';
import './feedback-trigger.css';

const Capture = lazy(() => import('./feedback-capture').then(module => ({ default: module.FeedbackCapture })));

export function FeedbackTrigger() {
    const { account } = useAuthState();
    return account ? <AccountTrigger key={account.id} account={account} /> : null;
}

function AccountTrigger({ account }: { account: Account }) {
    const { api } = useCore();
    const trigger = useRef<HTMLSpanElement>(null);
    const [allowed, setAllowed] = useState(false);
    const [open, setOpen] = useState(false);

    useEffect(() => {
        let live = true;
        api.request<{ allowed: boolean }>('GET', '/feedback-captures/allowed', undefined, { handleForbidden: false })
            .then(body => { if (live) setAllowed(body.allowed === true); })
            .catch(() => { if (live) setAllowed(false); });
        return () => { live = false; };
    }, [account, api]);

    useEffect(() => {
        if (!allowed) {
            setOpen(false);
            return;
        }
        let live = true;
        let uninstall: (() => void) | undefined;
        void import('./feedback-errors').then(module => { if (live) uninstall = module.installFeedbackErrors(api); });
        return () => {
            live = false;
            uninstall?.();
        };
    }, [allowed, api]);

    const wasOpen = useRef(false);
    useEffect(() => {
        if (wasOpen.current && !open && document.activeElement === document.body) trigger.current?.querySelector('button')?.focus();
        wasOpen.current = open;
    }, [open]);

    if (!allowed) return null;
    return (
        <>
            <span className="feedback-trigger" ref={trigger} data-testid="feedback-trigger" onPointerDown={event => event.stopPropagation()} onMouseDown={event => { event.preventDefault(); event.stopPropagation(); }} onClick={event => event.stopPropagation()}>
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
