import './overlays.css';

const notes = [
    { href: 'Cmd-01-Requests.dc.html', unread: true, hover: true, icon: 'add_circle', text: 'Lt.Varley.M requires your review on a promotion request for Pte.Kowalski.J', when: '4 minutes ago', open: true, clear: true },
    { href: 'Rec-3-Application-submitted.dc.html', unread: true, icon: 'comment', text: "Sgt.Thackeray.B replied to a comment on Tom Mercer's application", quote: 'Good first session. Happy to continue the process.', when: '1 hour ago', dot: true },
    { href: 'Rec-4-Application-accepted.dc.html', icon: 'group_add', text: "Tom Mercer's application was accepted by Sgt.Thackeray.B", when: '3 hours ago' },
    { icon: 'event_busy', text: 'Your review on an LOA request for Pte.Wren.B was overridden by Maj.Ashworth.R', when: 'Yesterday' },
    { icon: 'stars', text: 'You have been assigned as Commanding Officer JSFAW. Please change your TeamSpeak and Arma name to SqnLdr.Hartley.J', when: '5 days ago' },
];

export function BellPanel({ empty = false }: { empty?: boolean }) {
    if (empty) {
        return <div className="npn"><div className="nph"><h3>Notifications</h3><span className="sp" /></div><div className="nem"><i className="nmi">notifications_none</i><b>No notifications</b><span>Requests, application updates and changes to your rank or role show up here</span></div></div>;
    }
    return <div className="npn"><div className="nph"><h3>Notifications</h3><span className="nn">2 new</span><span className="sp" /><span className="nca"><i className="nmi">clear_all</i>Clear all</span></div><div className="nls">{notes.map(note => <a key={note.text} href={note.href} className={`nr${note.unread ? ' un' : ''}${note.hover ? ' hov' : ''}`}><span className="nt"><i className="nmi">{note.icon}</i></span><span className="nx"><span className="nm">{note.text}</span>{note.quote ? <span className="nq">{`“${note.quote}”`}</span> : null}<span className="nw">{note.when}{note.open ? <span className="go">Open<i className="nmi">chevron_right</i></span> : null}</span></span>{note.clear ? <><span className="nc"><i className="nmi">close</i></span><span className="ntip">Clear</span></> : null}{note.dot ? <span className="nudot" /> : null}</a>)}</div></div>;
}
