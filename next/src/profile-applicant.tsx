import { ParticleCanvas } from './particle-canvas';

const navigation = [
    ['home', 'Home', '/home'],
    ['info', 'About', '/about'],
    ['assignment', 'Application', '/application'],
    ['build', 'Modpack', '/modpack'],
];

export function Flag() {
    return <svg className="fl" width="64" height="64" viewBox="0 0 30 20" preserveAspectRatio="xMidYMid slice" role="img" aria-label="United Kingdom"><clipPath id="fc"><circle cx="15" cy="10" r="10" /></clipPath><g clipPath="url(#fc)"><rect width="30" height="20" fill="#012169" /><path d="M0 0L30 20M30 0L0 20" stroke="#fff" strokeWidth="4" /><path d="M0 0L30 20M30 0L0 20" stroke="#c8102e" strokeWidth="1.6" /><path d="M15 0V20M0 10H30" stroke="#fff" strokeWidth="6" /><path d="M15 0V20M0 10H30" stroke="#c8102e" strokeWidth="3.4" /></g></svg>;
}

export function ProfileApplicant() {
    return <div className="vh" data-px-host><div className="fx"><ParticleCanvas board="applicant-page" frame={{ width: 1440, height: 920 }} /></div><div className="gr" /><div className="vh-h"><span className="img-logo" role="img" aria-label="UKSF crest" style={{ display: 'inline-block', width: 36, height: 36, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center', flex: 'none' }} /><span className="t">United Kingdom Special Forces</span><span className="f" /><a href="/notifications" className="ic">notifications_none</a><span className="av">TM</span></div><div className="vh-b"><nav className="vh-n">{navigation.map(([icon, title, href]) => <a href={href} key={title}><span className="i">{icon}</span>{title}</a>)}</nav><main className="pg"><section className="pn band lft" data-band><ParticleCanvas board="applicant-band" /><div className="scrim" /><div className="bt"><div className="id"><Flag /><div><div className="k">Candidate</div><h1>Tom Mercer</h1></div></div></div></section><div className="cols"><div className="col"><section className="pn"><h2>Connections</h2><div className="cnr"><i>sports_esports</i><div className="tx"><b>Steam</b><span>Not connected</span></div><button className="btn sm">Connect</button></div><div className="cnr"><i>forum</i><div className="tx"><b>Discord</b><span>Not connected</span></div><button className="btn q sm">Connect</button></div><div className="cnr"><i>headset_mic</i><div className="tx"><b>TeamSpeak</b><span>Not connected</span></div><a href="/profile/teamspeak-select" className="btn q sm">Connect</a></div></section><section className="pn"><h2>Sign-in</h2><div className="kr"><span className="ki"><i className="mi">password</i></span><div className="tx"><b>Password</b><span>Changed 2 Mar 2026</span></div><a href="/profile/change-password" className="btn q sm">Change</a></div><div className="sbh">Passkeys</div><div className="ke eic"><i className="mi">key</i>No passkeys yet</div><button className="btn q sm wide"><i className="mi">add</i>Add a passkey</button></section></div><div className="col"><section className="pn"><div className="dh"><h2>Details</h2><a href="/profile/change-name" className="btn q sm">Change name</a></div><dl className="dl"><dt>Email</dt><dd>tom.mercer@example.com</dd></dl></section></div></div></main></div></div>;
}
