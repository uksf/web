import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { paintCanvas } from './ui/paint';
import sand from './sign-in-sand.json';
import phoneSand from './phone-sand.json';
import './ui/sign-in.css';
import './ui/sign-in-widths.css';

export function useBoardWidth(given?: number) {
    const [width, setWidth] = useState(given ?? (typeof window === 'undefined' ? 1440 : window.innerWidth));
    useLayoutEffect(() => {
        if (given != null) return;
        const read = () => setWidth(window.innerWidth);
        read();
        window.addEventListener('resize', read);
        return () => window.removeEventListener('resize', read);
    }, [given]);
    return given ?? width;
}

function PhoneSand() {
    const ref = useRef<HTMLCanvasElement>(null);
    const board = phoneSand.page;
    useLayoutEffect(() => { if (ref.current) paintCanvas(ref.current, board); }, [board]);
    return <canvas ref={ref} data-sign-in-sand="page" width={board.w} height={board.h} aria-hidden="true" style={{ width: 375, height: 812 }} />;
}

function Sand({ name }: { name: 'page' | 'band' }) {
    const ref = useRef<HTMLCanvasElement>(null);
    const board = sand[name];
    useLayoutEffect(() => { if (ref.current) paintCanvas(ref.current, board); }, [board]);
    return <canvas ref={ref} data-sign-in-sand={name} width={board.w} height={board.h} aria-hidden="true" style={name === 'page' ? { width: board.w, height: board.h } : undefined} />;
}


const phoneLogo = { display: 'inline-block', width: 30, height: 30, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center', flex: 'none' } as const;

export function AuthShell({ children, phone = false }: { children: ReactNode; phone?: boolean }) {
    if (phone) return <div className="vp sign-in" style={{ height: 812 }}><div className="fx"><PhoneSand /></div><div className="gr" /><div className="vp-h"><span className="img-logo" role="img" aria-label="UKSF crest" style={phoneLogo} /><span className="t">UKSF</span><span className="f" /><a href="/apply/information" className="btn sm">Apply</a></div><main className="pg">{children}</main><nav className="tbp"><a href="/public/home"><span className="i">home</span><span>Home</span></a><a href="/public/about"><span className="i">info</span><span>About</span></a><a href="/apply/information"><span className="i">assignment</span><span>Application</span></a></nav></div>;
    return <div className="vh sign-in"><div className="fx"><Sand name="page" /></div><div className="gr" /><div className="vh-h"><span className="img-logo" role="img" aria-label="UKSF crest" style={{ display: 'inline-block', width: 36, height: 36, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center', flex: 'none' }} /><span className="t">United Kingdom Special Forces</span><span className="f" /><a href="/apply/information" className="btn sm">Apply</a></div><div className="vh-b"><nav className="vh-n"><a href="/public/home"><span className="i">home</span>Home</a><a href="/public/about"><span className="i">info</span>About</a><a href="/apply/information"><span className="i">assignment</span>Application</a></nav><main className="pg"><div className="spl">{children}<section className="pn art"><Sand name="band" /><div className="scrim" /><div className="cap"><span className="k">United Kingdom Special Forces</span><b>Main operations every Saturday</b><span>Main operations every Saturday from 19:30 UK time. Training on Wednesdays</span></div></section></div></main></div></div>;
}
