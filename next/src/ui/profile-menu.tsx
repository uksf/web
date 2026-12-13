import './overlays.css';

export function ProfileMenu({ stop = false }: { stop?: boolean }) {
    return <div className="qmn"><div className="qwho">{stop ? <><b>Cpl.Whitlock.S</b><span>Viewed by SqnLdr.Hartley.J</span></> : <><b>SqnLdr.Hartley.J</b><span>james.hartley@example.com</span></>}</div>{stop ? <a className="hov"><i className="qmi">visibility_off</i>Stop viewing as Whitlock</a> : <a className="hov"><i className="qmi">person</i>Profile</a>}{stop ? <a><i className="qmi">person</i>Profile</a> : null}<a><i className="qmi">event_busy</i>New LOA</a><hr /><a><i className="qmi">logout</i>Sign out</a></div>;
}

export function ViewingTag() {
    return <span className="qtag"><i className="qmi" style={{ fontSize: 15 }}>visibility</i>Viewing as Cpl.Whitlock.S</span>;
}

export function VersionPill() {
    return <span className="qb p sm" style={{ marginRight: 6 }}><i className="qmi" style={{ fontSize: 16 }}>system_update</i>New version</span>;
}
