import { useState } from 'react';

const href = (protocol: string, host: string) => `${protocol}:${'/'.repeat(2)}${host}`;

type Message = { author: string; time: string; text: string; own?: boolean };

const shown: Message[] = [
    { author: 'Sgt.Thackeray.B', time: '4 days ago', text: 'Yes. You talk on TeamSpeak and on the in-game radio.' },
    { author: 'Sgt.Thackeray.B', time: '2 days ago', text: 'Are you free for a candidate op this Saturday at 19:30 UK time?' },
    { author: 'Rct.Mercer.T', time: '2 days ago', text: 'Yes, I can make Saturday. Modpack is installed.', own: true },
    { author: 'Sgt.Thackeray.B', time: '1 hour ago', text: 'Great. Join TeamSpeak at 19:00 and wait in the Candidates lobby.' },
];

const earlier: Message[] = [
    { author: 'Sgt.Thackeray.B', time: '6 days ago', text: 'Welcome. I will be your recruitment officer.' },
    { author: 'Rct.Mercer.T', time: '6 days ago', text: 'Thanks. What should I do first?', own: true },
    { author: 'Sgt.Thackeray.B', time: '5 days ago', text: 'Read the modpack guide and install it before Saturday.' },
    { author: 'Rct.Mercer.T', time: '5 days ago', text: 'Installed. The guide was clear.', own: true },
];

function Chat({ onSend }: { onSend: () => void }) {
    const [open, setOpen] = useState(false);
    const messages = open ? [...earlier, ...shown] : shown;
    return <><div className="cmt">{open ? null : <a className="more" href="/apply/submitted#earlier" onClick={event => { event.preventDefault(); setOpen(true); }}>Show 4 earlier messages</a>}{messages.map(message => <div className={message.own ? 'm me' : 'm'} key={`${message.author}-${message.text}`}><b>{message.author}</b><em>{message.time}</em><p>{message.text}</p></div>)}</div><div className="fld"><div className="inp ph ta"><textarea className="f" placeholder="Write a message to your SR1" aria-label="Message" /></div></div><div className="acts"><span className="sp" /><button type="button" className="btn q sm" onClick={onSend}>Send</button></div></>;
}

export function Submitted({ onSubmit }: { onSubmit: () => void }) {
    return <div className="fc wide"><div className="wb"><div className="acts"><span className="stp">Application</span><span className="sp" /><span className="stp">Submitted</span></div><div className="bar"><i style={{ width: '100%' }} /></div></div><div className="stack" style={{ gap: 4 }}><span className="k">Application to join UKSF</span><h1 className="ttl">Submitted</h1></div><div className="g2s" style={{ gridTemplateColumns: '1fr 380px' }}><div className="stack"><section className="pn acc"><span className="dic gold"><i className="mi">task_alt</i></span><h2>Application submitted</h2><p>We have your application. An SR1 recruitment officer will contact you soon</p><p>Your SR1 is your point of contact. They explain how we play and answer your questions</p><p>You can edit parts of your application below and message your SR1 here</p></section><section className="pn stack"><h3>Before your candidate op</h3><div className="cst"><div className="nx"><i className="n">1</i><span><b>Set up the modpack</b><small>Install the mods we play with. It takes about an hour</small></span><a className="btn sm" href="/modpack">Open the guide</a></div><div className="nx"><i className="n">2</i><span><b>Join TeamSpeak</b><small>uk-sf.co.uk. SR1s have a red <b style={{ color: '#ef5350' }}>R</b> tag. Ask them anything</small></span><a className="btn q sm" href={href('ts3server', 'uk-sf.co.uk')}>Join</a></div><div className="nx"><i className="n">3</i><span><b>Change your names</b><small>Set your Arma profile name and your TeamSpeak name to <b>Rct.Mercer.T</b></small></span></div></div><div className="cnote"><p>Every applicant plays one candidate op with us before joining. It shows you how we play, the missions we run and the people you will play with. Some ops are not typical of our normal missions. Your SR1 tells you if yours is one of them</p><p>Anyone can join the General Discussion lobby. Private Discussion lobbies are private. Ask the people inside before you join</p></div></section><section className="pn"><div className="acts"><div><h3>Edit Application</h3><p className="muted" style={{ margin: '6px 0 0' }}>Change your experience, background, role preferences and where you heard about UKSF</p></div><span className="sp" /><a className="btn q sm" href="/apply/details">Edit</a></div></section></div><section className="pn stack"><h3>Application Chat</h3><Chat onSend={onSubmit} /></section></div><p className="lead help" style={{ fontSize: 13, margin: 0 }}>If you need help, contact an SR1 (red R tag) on our <a href={href('ts3server', 'uk-sf.co.uk')}>TeamSpeak (uk-sf.co.uk)</a> or chat with us on <a href={href('http', 'discord.uk-sf.co.uk')}>Discord</a></p></div>;
}

export function Rejected({ onSubmit }: { onSubmit: () => void }) {
    return <div className="fc"><div className="wb"><div className="acts"><span className="stp">Application</span><span className="sp" /><span className="stp">Rejected</span></div><div className="bar"><i style={{ width: '100%' }} /></div></div><div className="stack" style={{ gap: 4 }}><span className="k">Application to join UKSF</span><h1 className="ttl">Rejected</h1></div><section className="pn acc"><span className="dic red"><i className="mi">person_off</i></span><h2>Application rejected</h2><p>We are sorry, but your application to join UKSF was rejected. Thank you for your interest in our unit. We hope you find a suitable alternative</p></section><section className="pn stack"><h3>Application Chat</h3><Chat onSend={onSubmit} /></section><p className="lead help" style={{ fontSize: 13, margin: 0 }}>If you need help, contact an SR1 (red R tag) on our <a href={href('ts3server', 'uk-sf.co.uk')}>TeamSpeak (uk-sf.co.uk)</a> or chat with us on <a href={href('http', 'discord.uk-sf.co.uk')}>Discord</a></p></div>;
}
