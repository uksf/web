import { useLayoutEffect, useRef } from 'react';
import { loadSandFields, paintField, windowField } from './sand-field';
import { bindSandPointer, runSand, sandSeed } from './site-sand-mount';
import { siteSandSim, type SiteSand } from './site-sand-sim';
import { siteApproved } from './site-sand-spec';

export type SandName = 'page' | 'page-phone' | 'page-out' | 'home' | 'phone' | 'phone-guest' | 'about' | 'login' | 'profile' | 'profile-phone';
export type SandTone = 'main' | 'side' | 'training';

export const toneColours: Record<SandTone, string> = { main: '#fec400', side: '#8fb08a', training: '#8aa4c0' };

const heroNames = new Set<SandName>(['home', 'phone', 'phone-guest', 'about', 'login', 'profile', 'profile-phone']);
const heroSize = { w: 880, h: 764 };

export function Sand({ name, className, tone }: { name: SandName; className?: string; tone?: SandTone }) {
    const ref = useRef<HTMLCanvasElement>(null);
    const hero = heroNames.has(name);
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
            void loadSandFields().then(fields => {
                if (dead) return;
                const colour = tone ? toneColours[tone] : undefined;
                const sized = hero ? heroSize : { w: Math.round(box.width), h: Math.round(box.height) };
                canvas.width = sized.w;
                canvas.height = sized.h;
                const field = hero ? paintField(windowField(fields.page, 280, 80, heroSize.w, heroSize.h), colour) : paintField(fields.page, colour);
                const home = hero ? paintField(fields.home, colour) : null;
                sim = siteSandSim(siteApproved, sandSeed(), sized.w, sized.h, home ? { x: 0, y: 0, w: sized.w, h: sized.h } : null, field, home, true);
                const unbind = stop;
                const halt = runSand(canvas, sim, still);
                stop = () => { unbind(); halt(); };
            }, () => undefined);
            return true;
        };
        const retry = () => { if (!begin() && !dead && tries++ < 30) raf = requestAnimationFrame(retry); };
        retry();
        return () => { dead = true; cancelAnimationFrame(raf); stop(); };
    }, [hero, tone]);
    return <canvas ref={ref} className={className} data-sand={name} data-tone={tone} width={hero ? heroSize.w : 1440} height={hero ? heroSize.h : 900} aria-hidden="true" />;
}

export function NoAoHeroSand({ tone, phone, className }: { tone: SandTone; phone: boolean; className?: string }) {
    return <Sand name={phone ? 'phone' : 'home'} tone={tone} className={className} />;
}
