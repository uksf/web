import { useLayoutEffect, useRef } from 'react';
import { Week } from './ui/week';
import { home, teams } from './home-fixture';
import { paintCanvas } from './ui/paint';
import sand from './public-sand.json';
import './ui/public-home.css';

function Sand({ name, frame }: { name: 'home' | 'page'; frame?: boolean }) {
    const ref = useRef<HTMLCanvasElement>(null);
    const board = sand[name];
    useLayoutEffect(() => { if (ref.current) paintCanvas(ref.current, board); }, [board]);
    return <canvas ref={ref} data-public-sand={name} width={board.w} height={board.h} aria-hidden="true" style={frame ? { width: board.w, height: board.h } : undefined} />;
}

function Community() {
    return <><div className="pn cm"><div className="cr"><span className="ci">forum</span><span className="cn"><b>Discord</b><small>{home.discord} online</small></span><a href="http://discord.uk-sf.co.uk" className="btn q sm">Open</a></div></div><div className="pn cm"><div className="cr"><span className="ci">headset_mic</span><span className="cn"><b>TeamSpeak</b><small>{home.teamSpeak} online</small></span><a href="ts3server://uk-sf.co.uk" className="btn q sm">Join</a></div><div className="tgs"><div className="ta-split">{teams.map(([title, ...names]) => <div className="tg" key={title}><small>{title}</small>{names.map(name => <span key={name}>{name}</span>)}</div>)}</div></div></div></>;
}

export function PublicHome() {
    return <div className="vh public-home"><div className="fx"><Sand name="page" frame /></div><div className="gr" /><div className="vh-h"><span className="img-logo" role="img" aria-label="UKSF crest" style={{ display: 'inline-block', width: 36, height: 36, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center', flex: 'none' }} /><span className="t">United Kingdom Special Forces</span><span className="f" /><a href="/public/sign-in" className="btn q sm">Sign in</a><a href="/apply/information" className="btn sm">Apply</a></div><div className="vh-b"><nav className="vh-n"><a className="on" href="/public/home"><span className="i">home</span>Home</a><a href="/public/about"><span className="i">info</span>About</a><a href="/apply/information"><span className="i">assignment</span>Application</a></nav><main className="vh-m"><section className="hero pn"><Sand name="home" /><div className="scrim" /><div className="tx"><div className="k">Arma 3 realism community</div><h1>Join UKSF</h1><p className="pt">Immersive, mature teamwork with high standards. Airborne, waterborne and mobility teams, aviation and full training</p><div className="meta"><span><b>Main ops</b> Saturday evenings</span><span><b>Training</b> Wednesday evenings</span></div><div className="cta"><a href="/apply/information" className="btn">Apply to join</a><a href="/public/about" className="btn q">About UKSF</a></div></div></section><aside className="side"><Week /><Community /></aside><section className="gal mos">{[0, 1, 2, 3, 4].map(i => <img key={i} src={`/public-gallery/${i}.jpg`} alt="UKSF in action" />)}</section></main></div></div>;
}
