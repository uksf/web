import { useLayoutEffect, useRef } from 'react';
import './about-images.css';
import './section.css';
import sand from './about-sand.json';
import { paintCanvas } from '../../../ui/paint';

const facts = [['Main ops', 'Saturday 19:30'], ['Training', 'Wednesday 19:30'], ['Running since', '2011'], ['Basic Training', '4 weeks']];
const sections = [
    ['Who we are', '50% 14%', 'UKSF is an Arma 3 milsim community, modelled on the British task force that runs special forces missions around the world. We have run since 2011.', 'Our members do many types of mission, in many environments, with a wide range of skills. We teach the basics, but we are not a unit for the casual Arma player.'],
    ['What we value', '22% center', 'Everyone is here to have fun. Operations challenge the team and you, and stay enjoyable for everyone.', 'Be mature, whatever your age. Each unit splits into small teams, and your team depends on you.', 'Hold yourself and the people around you to a high standard. Immersion matters: communications, procedures, intel, and operational documents.'],
    ['Special forces', '45% center', 'Our teams take on Airborne, Waterborne, and Mobility roles, and more.', 'Missions range from large operations and strikes on key targets to work in civilian clothes, counter-insurgency, and playing the insurgent.'],
    ['Aviation', '33% center', 'Our aviation wing supports the ground teams on every operation.', 'Fly rotary transport, attack helicopters, or fixed-wing aircraft, with full procedures and Air Traffic Control and Combat Air Controller communications.'],
    ['Training', '50% center', 'Everyone does Basic Training first: 4 phases, at least 4 weeks.', 'Then you can train for a role, such as NCO, Officer, or Team Medic, or for a specialist unit: Medic, radio operator or forward air controller (RTO/FAC), Sniper, the Joint Special Forces Aviation Wing (JSFAW), or Mortars.'],
    ['When we play', '80% center', 'Main operations: every Saturday from 19:30 UK time, until late.', 'Training: every Wednesday from 19:30 UK time, until about 22:00. Specialist units also train on other days.', 'Optional side operations sometimes run on other evenings.'],
];

function AboutCanvas() {
    const ref = useRef<HTMLCanvasElement>(null);
    useLayoutEffect(() => { if (ref.current) paintCanvas(ref.current, sand.band); }, []);
    return <canvas ref={ref} data-sand="band" width={sand.band.w} height={sand.band.h} aria-hidden="true" />;
}

function About() {
    return <div className="abt"><div className="hero"><div className="art"><AboutCanvas /><div className="scrim" /></div><div className="cap"><span className="ak">About UKSF</span><h1>British special forces, in Arma 3, since 2011</h1><p className="lead">We are a milsim community that plays as a British special forces task force. This page tells you how we play, what we value, and how to join</p></div></div><div className="facts">{facts.map(([label, value]) => <div className="pn" key={label}><span className="ak">{label}</span><b>{value}</b></div>)}</div><div className="grid2">{sections.map(([title, position, ...paragraphs], index) => <section className="pn side" key={title}><div className={`ph ${index === 0 ? 'c1' : `img-about-a${index + 1}`}`} style={{ backgroundPosition: position }} /><div className="in"><h2 className="at">{title}</h2>{paragraphs.map(text => <p key={text}>{text}</p>)}</div></section>)}</div></div>;
}

export function AboutPage() {
    return <div className="info info-about" data-testid="about"><About /></div>;
}
