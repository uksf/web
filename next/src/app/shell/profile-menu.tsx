import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth, useAuthState } from '../../core/auth-context';
import { isAbort } from '../../core/auth';
import { claims } from '../../core/session';
import { useCore } from '../core-context';
import { useApiQuery } from '../query';

type Named = { displayName?: string; email?: string; firstname?: string; lastname?: string };

export function initials(account: Named): string {
    const letters = [account.firstname, account.lastname].map(part => part?.trim()[0] ?? '').join('');
    return (letters || memberName(account)[0]).toUpperCase();
}

function memberName(account: Named): string {
    const personal = [account.firstname, account.lastname].map(part => part?.trim()).filter(Boolean).join(' ');
    return account.displayName?.trim() || personal || 'Account';
}

function useSignOut() {
    const auth = useAuth();
    const client = useQueryClient();
    const navigate = useNavigate();
    return () => {
        navigate('/login', { state: 'signed-out' });
        auth.logout();
        client.clear();
    };
}

export function ProfileMenu({ phone }: { phone: boolean }) {
    const auth = useAuth();
    const { account, permissions, impersonated } = useAuthState();
    const { session, messages } = useCore();
    const client = useQueryClient();
    const navigate = useNavigate();
    const location = useLocation();
    const signOut = useSignOut();
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    const impersonator = impersonated ? String(claims(session.token).impersonator ?? '') : '';
    const viewer = useApiQuery<Named>(impersonator ? `/accounts/${encodeURIComponent(impersonator)}` : null);
    useEffect(() => setOpen(false), [location.pathname]);
    useEffect(() => {
        if (!open) return;
        const onClick = (event: MouseEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false); };
        const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
        document.addEventListener('click', onClick);
        document.addEventListener('keydown', onKey);
        return () => { document.removeEventListener('click', onClick); document.removeEventListener('keydown', onKey); };
    }, [open]);
    const turn = useRef(new AbortController());
    useEffect(() => () => turn.current.abort(), []);
    if (!account) return null;
    const me = account as Named & typeof account;
    const name = memberName(me);
    const stop = () => {
        setOpen(false);
        const signal = turn.current.signal;
        auth.stopImpersonating(signal).then(() => {
            client.clear();
            navigate('/home');
        }, (error: { error?: string; name?: string }) => {
            if (isAbort(error) || signal.aborted) return;
            messages.failed(error?.error || 'Stopping the view failed');
        });
    };
    return <div className="app-profile" ref={ref}>
        <button type="button" className={`${phone ? 'av' : 'app-name'}${impersonated ? ' qimp' : ''}`} aria-label={`Profile menu, ${name}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>{phone ? initials(me) : <><b>{name}</b><i className="qmi" aria-hidden="true">expand_more</i></>}</button>
        {open ? <div className="qmn" role="menu">
            <div className="qwho"><b>{name}</b><span>{impersonated ? `Viewed by ${viewer.data?.displayName ?? 'an admin'}` : me.email ?? ''}</span></div>
            {impersonated ? <button type="button" role="menuitem" onClick={stop}><i className="qmi">visibility_off</i>{`Stop viewing as ${me.firstname ?? name}`}</button> : null}
            <Link role="menuitem" to="/profile"><i className="qmi">person</i>Profile</Link>
            {permissions.includes('MEMBER') ? <Link role="menuitem" to="/personnel/loas" state={{ newLoa: true }} onClick={() => setOpen(false)}><i className="qmi">event_busy</i>New LOA</Link> : null}
            <hr />
            <button type="button" role="menuitem" onClick={signOut}><i className="qmi">logout</i>Sign out</button>
        </div> : null}
    </div>;
}

export function ViewingTag({ phone }: { phone: boolean }) {
    const { account, impersonated } = useAuthState();
    if (!impersonated || !account) return null;
    const name = memberName(account as Named);
    return <span className="qtag"><i className="qmi">visibility</i><span>{phone ? name : `Viewing as ${name}`}</span></span>;
}
