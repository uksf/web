import { useEffect, useRef } from 'react';
import { RetryButton } from '../../ui/retry-button';
import { timeAgo } from '../time';
import { useNotifications } from './notifications-data';

export function Notifications({ phone }: { phone: boolean }) {
    const state = useNotifications();
    const ref = useRef<HTMLDivElement>(null);
    const { open, setOpen } = state;
    useEffect(() => {
        if (!open) return;
        const onClick = (event: MouseEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false); };
        const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
        document.addEventListener('click', onClick);
        document.addEventListener('keydown', onKey);
        return () => { document.removeEventListener('click', onClick); document.removeEventListener('keydown', onKey); };
    }, [open, setOpen]);
    if (!state.enabled) return null;
    const count = state.unread.length;
    const icon = state.notifications.length ? 'notifications' : 'notifications_none';
    return <div className="app-bell" ref={ref}>
        <button type="button" className={open || count ? 'ic bell' : 'ic'} aria-label={count ? `Notifications, ${count} new` : 'Notifications'} aria-expanded={open} onClick={state.toggle}>{icon}{count ? <span className="bdg">{count}</span> : null}</button>
        {open ? <div className={phone ? 'npn ph' : 'npn'} role="dialog" aria-label="Notifications">
            <div className="nph"><h3>Notifications</h3>{count ? <span className="nn">{`${count} new`}</span> : null}<span className="sp" />{state.notifications.length ? <button type="button" className="nca" onClick={() => state.dismiss(state.notifications)}><i className="nmi">clear_all</i>Clear all</button> : null}</div>
            {state.query.isError ? <div className="app-bell-failed" role="alert"><span>{state.query.data ? 'Notifications did not refresh' : 'Notifications did not load'}</span><RetryButton className="nca" onRetry={() => state.query.refetch()}>Try again</RetryButton></div> : null}
            {state.notifications.length ? <div className="nls">{state.notifications.map(item => <div key={item.id} className={item.read ? 'nr' : 'nr un'} data-testid="notification">
                <span className="nt"><i className="nmi">{item.icon}</i></span>
                {item.link ? <button type="button" className="nx" onClick={() => state.openNotification(item)}><span className="nm">{item.message}</span><span className="nw"><time dateTime={item.timestamp} title={new Date(item.timestamp).toLocaleString('en-GB')}>{timeAgo(item.timestamp)}</time><span className="go">Open<i className="nmi">chevron_right</i></span></span></button>
                    : <span className="nx"><span className="nm">{item.message}</span><span className="nw"><time dateTime={item.timestamp}>{timeAgo(item.timestamp)}</time></span></span>}
                <button type="button" className="nc" aria-label="Clear notification" title="Clear" onClick={() => state.dismiss([item])}><i className="nmi">close</i></button>
            </div>)}</div>
                : state.query.isError ? null : <div className="nem"><i className="nmi">notifications_none</i><b>No notifications</b><span>Requests, application updates and changes to your rank or role show up here</span></div>}
        </div> : null}
    </div>;
}
