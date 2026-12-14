import { useState } from 'react';

export type Message = { author: string; time: string; text: string; own?: boolean };

const messages: Message[] = [
    { author: 'Sgt.Thackeray.B', time: '4 days ago', text: 'Yes. You talk on TeamSpeak and on the in-game radio.' },
    { author: 'Sgt.Thackeray.B', time: '2 days ago', text: 'Are you free for a candidate op this Saturday at 19:30 UK time?' },
    { author: 'Rct.Mercer.T', time: '2 days ago', text: 'Yes, I can make Saturday. Modpack is installed.', own: true },
    { author: 'Sgt.Thackeray.B', time: '1 hour ago', text: 'Great. Join TeamSpeak at 19:00 and wait in the Candidates lobby.' },
];

function Facts({ values, className }: { values: [string, string][]; className: string }) {
    return <div className={className} style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>{values.map(([label, value]) => <div key={label}><small>{label}</small><span>{value}</span></div>)}</div>;
}

export function Accepted({ earlier, onShowEarlier }: { earlier: Message[]; onShowEarlier: () => void }) {
    const [showEarlier, setShowEarlier] = useState(false);
    return <div className="fc"><div className="stack" style={{ gap: 4 }}><span className="k">Your application</span><h1 className="ttl">Accepted</h1></div><div className="pn rvp"><h3>Application</h3><Facts className="rvfa" values={[[ 'Applied', '24 Nov 2026' ], [ 'Accepted', '27 Nov 2026' ], [ 'SR1', 'Sgt.Thackeray.B' ]]} /></div><div className="pn rvp"><h3>Your details</h3><Facts className="rvf" values={[[ 'Name', 'Tom Mercer' ], [ 'Date of birth', '14 Mar 1998' ], [ 'Found us through', 'Reddit' ], [ 'Military experience', 'No' ]]} /><div className="rvt"><small>Background</small><p>Software tester from Leeds. I play most evenings and I like slow, planned operations.</p></div></div><div className="pn rvp"><h3>Experience</h3><div className="rvt"><small>Arma experience</small><p>Around 2,000 hours, mostly co-op and some public milsim servers.</p></div><div className="rvt"><small>Previous units</small><p>No</p></div><div className="rvt"><small>Role preferences</small><div className="rvch"><span>Medic</span></div></div></div><div className="pn rvp"><h3>Application chat</h3><div className="rvm">{showEarlier ? null : <a className="more" href="/apply/accepted#earlier" onClick={event => { event.preventDefault(); setShowEarlier(true); onShowEarlier(); }}>Show 4 earlier messages</a>}{(showEarlier ? [...earlier, ...messages] : messages).map(message => <div className={message.own ? 'm me' : 'm'} key={`${message.author}-${message.text}`}><b>{message.author}</b><em>{message.time}</em><p>{message.text}</p></div>)}</div><span className="rvn"><i className="mi">lock</i>This chat closed when you joined</span></div></div>;
}
