import { useLayoutEffect, useRef } from 'react';
import { crestPaint } from './crest-paint';
import { crestPreset } from './crest-preset';
import { crestCreate, crestSettle, crestStep, type CrestSim } from './crest-sim';

function mountCrest(canvas: HTMLCanvasElement) {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let stopped = false;
    let tries = 0;
    const start = () => {
        if (canvas.clientWidth < 2 || canvas.clientHeight < 2) return false;
        const spec = crestPreset();
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        const seed = Math.floor(Math.random() * 2147483646) + 1;
        let sim = crestCreate(spec, seed, canvas.clientWidth, canvas.clientHeight);
        canvas.width = Math.round(sim.w * ratio);
        canvas.height = Math.round(sim.h * ratio);
        const paint = (live: CrestSim) => {
            const g = canvas.getContext('2d');
            if (g) crestPaint(g, live, canvas.width / live.w);
        };
        if (still) { crestSettle(sim); paint(sim); canvas.dataset.ready = '1'; return true; }
        let last = 0;
        const frame = (now: number) => {
            if (stopped) return;
            const counter = (window as Window & { crestFrames?: { n: number } }).crestFrames;
            if (counter) counter.n += 1;
            const cap = 6000 / Math.max(40, sim.wind * 1.35);
            const dt0 = Math.min(last ? now - last : 16.7, cap);
            last = now;
            let dt = dt0;
            if (sim.t >= sim.cycle) { sim = crestCreate(spec, (sim.seed + 7919) >>> 0, sim.w, sim.h); dt = 16.7; }
            crestStep(sim, dt);
            paint(sim);
            if (!stopped) raf = requestAnimationFrame(frame);
        };
        canvas.dataset.ready = '1';
        raf = requestAnimationFrame(frame);
        return true;
    };
    const retry = () => { if (!stopped && !start() && tries++ < 120) raf = requestAnimationFrame(retry); };
    retry();
    return () => { stopped = true; cancelAnimationFrame(raf); canvas.dataset.crest = 'stopped'; };
}

export function CrestLoader({ className }: { className?: string }) {
    const ref = useRef<HTMLCanvasElement>(null);
    useLayoutEffect(() => {
        const canvas = ref.current;
        if (!canvas) return;
        return mountCrest(canvas);
    }, []);
    return <canvas ref={ref} className={className ?? 'sld lg'} data-crest="" aria-hidden="true" />;
}
