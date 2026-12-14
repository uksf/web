import { useLayoutEffect, useRef } from 'react';
import sand from '../../../sign-in-sand.json';
import { paintCanvas } from '../../../ui/paint';

export function LoginArt() {
    const ref = useRef<HTMLCanvasElement>(null);
    useLayoutEffect(() => { if (ref.current) paintCanvas(ref.current, sand.band); }, []);
    return <section className="app-login-art" aria-label="United Kingdom Special Forces">
        <canvas ref={ref} aria-hidden="true" />
        <div className="scrim" />
        <div className="cap"><span className="k">United Kingdom Special Forces</span><b>Main operations every Saturday</b><span>Main operations every Saturday from 19:30 UK time. Training on Wednesdays</span></div>
    </section>;
}
