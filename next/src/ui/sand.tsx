import { useLayoutEffect, useRef } from 'react';
import { loadPageField, loadSandFigure, windowField, type SandFigure } from './sand-field';
import { sandTerrain } from './sand-terrain';
import { bindSandPointer, runSand, sandSeed } from './site-sand-mount';
import { siteSandSim, type SiteSand } from './site-sand-sim';
import { siteApproved, type SandField, type SandHero } from './site-sand-spec';

export type SandName = 'page' | 'page-phone' | 'page-out' | 'home' | 'phone' | 'phone-guest' | 'about' | 'about-phone' | 'login' | 'profile' | 'profile-phone';
export type SandTone = 'main' | 'side' | 'training';

export const toneColours: Record<SandTone, string> = { main: '#fec400', side: '#8fb08a', training: '#8aa4c0' };

const heroNames = new Set<SandName>(['home', 'phone', 'phone-guest']);
const figureNames: readonly SandName[] = ['about', 'about-phone', 'login', 'profile', 'profile-phone'];
const isFigure = (name: SandName): name is SandFigure => figureNames.includes(name);
const heroSize = { w: 880, h: 764 };

type SandPlan = { w: number; h: number; hero: SandHero | null; field: SandField; home: SandField | null };

function planSand(name: SandName, box: DOMRect): Promise<SandPlan> {
    if (isFigure(name)) return loadSandFigure(name).then(figure => ({ w: figure.w, h: figure.h, hero: null, field: figure, home: null }));
    return loadPageField().then(page => heroNames.has(name)
        ? { ...heroSize, hero: { x: 0, y: 0, ...heroSize }, field: windowField(page, 280, 80, heroSize.w, heroSize.h), home: sandTerrain(sandSeed()) }
        : { w: Math.round(box.width), h: Math.round(box.height), hero: null, field: page, home: null });
}

export function Sand({ name, className, tone }: { name: SandName; className?: string; tone?: SandTone }) {
    const ref = useRef<HTMLCanvasElement>(null);
    const shown = useRef<{ sim: SiteSand; redraw: () => void } | null>(null);
    const colour = tone ? toneColours[tone] : undefined;
    const latestColour = useRef(colour);
    const hero = heroNames.has(name);
    useLayoutEffect(() => {
        latestColour.current = colour;
        shown.current?.sim.tint(colour);
        shown.current?.redraw();
    }, [colour]);
    useLayoutEffect(() => {
        const canvas = ref.current;
        if (!canvas) return;
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let sim: SiteSand | null = null;
        let stop = still ? () => undefined : bindSandPointer(canvas, () => sim);
        let dead = false;
        let raf = 0;
        let tries = 0;
        const begin = () => {
            const box = canvas.getBoundingClientRect();
            if (box.width < 2 || box.height < 2) return false;
            void planSand(name, box).then(plan => {
                if (dead) return;
                canvas.width = plan.w;
                canvas.height = plan.h;
                sim = siteSandSim(siteApproved, sandSeed(), plan.w, plan.h, plan.hero, plan.field, plan.home, true);
                sim.tint(latestColour.current);
                const unbind = stop;
                const { halt, redraw } = runSand(canvas, sim, still);
                shown.current = { sim, redraw };
                stop = () => { unbind(); halt(); shown.current = null; };
            }, () => undefined);
            return true;
        };
        const retry = () => { if (!begin() && !dead && tries++ < 30) raf = requestAnimationFrame(retry); };
        retry();
        return () => { dead = true; cancelAnimationFrame(raf); stop(); };
    }, [name]);
    return <canvas ref={ref} className={className} data-sand={name} data-tone={tone} width={hero ? heroSize.w : 1440} height={hero ? heroSize.h : 900} aria-hidden="true" />;
}
