import { useLayoutEffect, useRef, useSyncExternalStore, type CSSProperties } from 'react';
import sand from './apply-sand.json';
import discordSand from './apply-discord-sand.json';
import steamSand from './apply-steam-sand.json';
import loadingSand from './apply-loading-sand.json';
import acceptedSand from './apply-accepted-sand.json';
import phoneSand from './apply-phone-sand.json';
import identitySand from './apply-identity-sand.json';
import passkeySand from './apply-passkey-sand.json';
import emailSand from './apply-email-sand.json';
import teamspeakSand from './apply-teamspeak-sand.json';
import detailsSand from './apply-details-sand.json';
import submittedSand from './apply-submitted-sand.json';
import submittedWideSand from './apply-submitted-wide-sand.json';
import rejectedSand from './apply-rejected-sand.json';
import { Accepted } from './apply-accepted';
import { CommunicationsLoading } from './apply-loading';
import { ConnectPlatform } from './apply-discord';
import { Details } from './apply-details';
import { Email } from './apply-email';
import { Identity } from './apply-identity';
import { Rejected, Submitted } from './apply-submitted';
import { TeamSpeak } from './apply-teamspeak';
import { paintCanvas } from './ui/paint';

export type ApplyStep = 'identity' | 'passkey' | 'email' | 'teamspeak' | 'details' | 'submitted' | 'rejected';

const frames: Record<ApplyStep, [string, string]> = { identity: ['1390px', '1326px'], passkey: ['1340px', '1276px'], email: ['900px', '836px'], teamspeak: ['900px', '836px'], details: ['1310px', '1246px'], submitted: ['1200px', '1136px'], rejected: ['900px', '836px'] };
const stepSand = { identity: identitySand, passkey: passkeySand, email: emailSand, teamspeak: teamspeakSand, details: detailsSand, submitted: submittedSand, rejected: rejectedSand };

function Sand({ platform, tablet, phone = false, step, narrow = false }: { platform?: 'Discord' | 'Steam' | 'loading' | 'accepted'; tablet: boolean; phone?: boolean; step?: ApplyStep; narrow?: boolean }) {
    const data = phone ? phoneSand : step === 'submitted' && narrow ? submittedWideSand : step ? stepSand[step] : platform === 'Discord' ? discordSand : platform === 'Steam' ? steamSand : platform === 'loading' ? loadingSand : platform === 'accepted' ? acceptedSand : sand;
    const ref = useRef<HTMLCanvasElement>(null);
    useLayoutEffect(() => { if (ref.current) paintCanvas(ref.current, data); }, [data]);
    return <canvas ref={ref} data-sand="apply" width={data.w} height={data.h} style={{ width: phone ? data.w : tablet ? 768 : narrow ? 1024 : data.w, height: phone ? data.h : tablet ? 1420 : platform === 'accepted' ? 1260 : data.h }} aria-hidden="true" />;
}

function ApplyHeader({ discord }: { discord: boolean }) {
    return <div className="vh-h"><span className="img-logo" role="img" aria-label="UKSF crest" style={{ display: 'inline-block', width: 36, height: 36, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center', flex: 'none' }} /><span className="t">United Kingdom Special Forces</span><span className="f" />{discord ? <><a href="/home/notifications" className="ic">notifications_none</a><a href="/home/profile" className="av">TM</a></> : <a href="/public/sign-in" className="btn q sm">Sign in</a>}</div>;
}

function ApplyNav({ discord, accepted }: { discord: boolean; accepted: boolean }) {
    if (accepted) return <nav className="vh-n">{[['home', 'Home', '/home'], ['memory', 'Units', '/units'], ['public', 'Operations', '/operations'], ['people', 'Personnel', '/personnel'], ['build', 'Modpack', '/modpack'], ['layers', 'Information', '/information']].map(([icon, title, href]) => <a href={href} key={title}><span className="i">{icon}</span>{title}</a>)}</nav>;
    return <nav className="vh-n"><a href="/public/home"><span className="i">home</span>Home</a><a href="/public/about"><span className="i">info</span>About</a><a href="/apply/information" className="on"><span className="i">assignment</span>Application</a>{discord ? <a href="/modpack"><span className="i">build</span>Modpack</a> : null}</nav>;
}

const facts = [['Main ops', 'Saturday 19:30', 'until late'], ['Training', 'Wednesday 19:30', 'until ~22:00'], ['Attendance', '3 main ops', 'a month'], ['Game requirements', 'Arma 3 + APEX', 'no other DLC needed']];

function Information() {
    return <div className="fc"><div className="wb"><div className="acts"><span className="stp">Step 1 of 5</span><span className="sp" /><span className="stp">Next: Identity</span></div><div className="bar"><i style={{ width: '10%' }} /></div></div><div className="stack" style={{ gap: 4 }}><span className="k">Application to join UKSF</span><h1 className="ttl">Information</h1><p className="lead">Thanks for your interest in UKSF. This page tells you what being a member is like, so you know what you are signing up for. If anything is unclear, ask us on <a href="http://discord.uk-sf.co.uk">Discord</a></p></div><div className="fx4" style={{ gridTemplateColumns: '1fr 1fr' }}>{facts.map(([label, value, detail]) => <div className="pn" key={label}><span className="k">{label}</span><b>{value}</b><span>{detail}</span></div>)}</div><section className="pn"><div className="ttl" style={{ fontSize: 20 }}>How we play</div><div className="isec" style={{ padding: '14px 0 0' }}><p>British Special Forces operations, played with British Military procedures and a debrief after every op. Optional side ops sometimes run on other evenings.</p><p>We have run since 2011, and many of our members have been here for 7 to 10 years. We look for members who want to stay.</p></div></section><section className="pn"><div className="ttl" style={{ fontSize: 20 }}>What we ask of you</div><div className="isec" style={{ padding: '14px 0 0' }}><p>Make about 3 main ops a month. If you cannot make one, or a Wednesday training, post a leave of absence (LOA) on the website before noon that day. Three absences in a row can lead to a discharge.</p><p>Arma 3 and the APEX DLC, on a PC that runs the game well above vanilla performance.</p><p>One milsim unit at a time. Speak up, take the initiative, and use common sense.</p></div></section><section className="pn"><div className="ttl" style={{ fontSize: 20 }}>After you join</div><div className="isec" style={{ padding: '14px 0 0' }}><p>Basic Training: 4 phases, at least 4 weeks.</p><p>Then the Special Forces Support Group (SFSG), where you will train for troop skills.</p><p>After that, you can train for a role, such as NCO, Officer, or Team Medic, or for a specialist unit: Medic, radio operator or forward air controller (RTO/FAC), Sniper, or the Joint Special Forces Aviation Wing (JSFAW).</p><p>Questions? Ask us on <a href="http://discord.uk-sf.co.uk">Discord</a> or <a href="ts3server://uk-sf.co.uk">TeamSpeak (uk-sf.co.uk)</a>.</p></div></section><div className="nav2"><span className="nsi">Already started an application? <a href="/public/sign-in">Sign in</a> to continue</span><span className="sp" /><a href="/apply/identity" className="btn">Next</a></div><p className="lead help" style={{ fontSize: 13, margin: 0 }}>If you need help, contact an SR1 (red R tag) on our <a href="ts3server://uk-sf.co.uk">TeamSpeak (uk-sf.co.uk)</a> or chat with us on <a href="http://discord.uk-sf.co.uk">Discord</a></p></div>;
}

function subscribeViewport(callback: () => void) {
    window.addEventListener('resize', callback);
    return () => window.removeEventListener('resize', callback);
}

function viewportWidth() { return window.innerWidth; }

function StepBody({ step }: { step: ApplyStep }) {
    if (step === 'identity') return <Identity onSubmit={() => {}} />;
    if (step === 'passkey') return <Identity passkey onSubmit={() => {}} />;
    if (step === 'email') return <Email onSubmit={() => {}} onResend={() => {}} />;
    if (step === 'teamspeak') return <TeamSpeak onSubmit={() => {}} />;
    if (step === 'details') return <Details onSubmit={() => {}} />;
    if (step === 'submitted') return <Submitted onSubmit={() => {}} />;
    return <Rejected onSubmit={() => {}} />;
}

export function Apply({ platform, tablet, phone, step, narrow }: { platform?: 'Discord' | 'Steam' | 'loading' | 'accepted'; tablet?: boolean; phone?: boolean; step?: ApplyStep; narrow?: boolean }) {
    const width = useSyncExternalStore(subscribeViewport, viewportWidth, () => 1440);
    const viewportTablet = width <= 768 && width > 600;
    const submittedNarrow = narrow ?? (step === 'submitted' && width <= 1024 && width > 600);
    if (!platform && !step && (phone ?? width <= 600)) return <div className="vp apply apply-phone" style={{ height: 1880 }}><div className="fx"><Sand tablet={false} phone /></div><div className="gr" /><div className="vp-h"><span className="img-logo" role="img" aria-label="UKSF crest" style={{ display: 'inline-block', width: 30, height: 30, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center', flex: 'none' }} /><span className="t">UKSF</span><span className="f" /><a href="/public/sign-in" className="btn q sm">Sign in</a></div><main className="pg"><Information /></main><nav className="tbp"><a href="/public/home"><span className="i">home</span><span>Home</span></a><a href="/public/about"><span className="i">info</span><span>About</span></a><a href="/apply/information" className="on"><span className="i">assignment</span><span>Application</span></a></nav></div>;
    const signedIn = !!platform || (step != null && step !== 'identity' && step !== 'passkey');
    const frame = step ? frames[step] : null;
    const shell = { ['--apply-h']: frame?.[0], ['--apply-b']: frame?.[1] } as CSSProperties;
    return <div className={`vh apply${step ? ' apply-step' : ''}${platform ? ' apply-discord' : ''}${platform === 'accepted' ? ' apply-accepted' : ''}`} style={frame ? shell : undefined}><div className="fx"><Sand platform={platform} tablet={!platform && !step && (tablet ?? viewportTablet)} step={step} narrow={submittedNarrow} /></div><div className="gr" /><ApplyHeader discord={signedIn} /><div className="vh-b"><ApplyNav discord={signedIn} accepted={platform === 'accepted'} /><main className="pg">{step ? <StepBody step={step} /> : platform === 'accepted' ? <Accepted earlier={[
        { author: 'Rct.Mercer.T', time: '6 days ago', text: 'Hello, I have applied to join UKSF.', own: true },
        { author: 'Sgt.Thackeray.B', time: '6 days ago', text: 'Welcome. Please let us know if you have questions.' },
        { author: 'Rct.Mercer.T', time: '5 days ago', text: 'Thank you. How does communication work?', own: true },
        { author: 'Sgt.Thackeray.B', time: '5 days ago', text: 'We use TeamSpeak and the in-game radio.' },
    ]} onShowEarlier={() => {}} /> : platform === 'loading' ? <CommunicationsLoading /> : platform ? <ConnectPlatform platform={platform} onSubmit={() => {}} /> : <Information />}</main></div></div>;
}
