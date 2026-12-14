import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useCore } from '../../core-context';
import { discordUrl, teamspeakUrl, trackEvent } from './application-data';
import { Help, StepHead } from './application-parts';

const facts = [['Main ops', 'Saturday 19:30', 'until late'], ['Training', 'Wednesday 19:30', 'until ~22:00'], ['Attendance', '3 main ops', 'a month'], ['Game requirements', 'Arma 3 + APEX', 'no other DLC needed']];

const discord = <a href={discordUrl} target="_blank" rel="noreferrer">Discord</a>;

export function InformationStep({ onNext, signedIn }: { onNext: () => void; signedIn: boolean }) {
    const { api } = useCore();
    const started = useRef(Date.now());
    const sent = useRef(false);
    const sendDuration = () => {
        if (sent.current) return;
        sent.current = true;
        trackEvent(api, 'info_page_duration', Math.round((Date.now() - started.current) / 1000));
    };
    useEffect(() => {
        trackEvent(api, 'info_page_view');
        return sendDuration;
    }, []);
    const next = () => {
        trackEvent(api, 'info_page_next');
        sendDuration();
        onNext();
    };
    return <div className="fc">
        <StepHead step="Step 1 of 5" next="Next: Identity" bar="10%" title="Information" lead={<>Thanks for your interest in UKSF. This page tells you what being a member is like, so you know what you are signing up for. If anything is unclear, ask us on {discord}</>} />
        <div className="fx4">{facts.map(([label, value, detail]) => <div className="pn" key={label}><span className="k">{label}</span><b>{value}</b><span>{detail}</span></div>)}</div>
        <section className="pn"><h2 className="st">How we play</h2><div className="isec"><p>British Special Forces operations, played with British Military procedures and a debrief after every op. Optional side ops sometimes run on other evenings.</p><p>We have run since 2011, and many of our members have been here for 7 to 10 years. We look for members who want to stay.</p></div></section>
        <section className="pn"><h2 className="st">What we ask of you</h2><div className="isec"><p>Make about 3 main ops a month. If you cannot make one, or a Wednesday training, post a leave of absence (LOA) on the website before noon that day. Three absences in a row can lead to a discharge.</p><p>Arma 3 and the APEX DLC, on a PC that runs the game well above vanilla performance.</p><p>One milsim unit at a time. Speak up, take the initiative, and use common sense.</p></div></section>
        <section className="pn"><h2 className="st">After you join</h2><div className="isec"><p>Basic Training: 4 phases, at least 4 weeks.</p><p>Then the Special Forces Support Group (SFSG), where you will train for troop skills.</p><p>After that, you can train for a role, such as NCO, Officer, or Team Medic, or for a specialist unit: Medic, radio operator or forward air controller (RTO/FAC), Sniper, or the Joint Special Forces Aviation Wing (JSFAW).</p><p>Questions? Ask us on {discord} or <a href={teamspeakUrl}>TeamSpeak (uk-sf.co.uk)</a>.</p></div></section>
        <div className="nav2">{signedIn ? null : <span className="nsi">Already started an application? <Link to="/login" onClick={() => window.localStorage.setItem('auth_redirect_url', '/application')}>Sign in</Link> to continue</span>}<span className="sp" /><button type="button" className="btn" onClick={next}>Next</button></div>
        <Help />
    </div>;
}
