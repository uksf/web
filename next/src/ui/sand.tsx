import { useLayoutEffect, useRef } from 'react';
import boards from '../particles.json';
import extra from '../sand-extra.json';
import dust from '../sand-dust.json';
import about from '../app/pages/info/about-sand.json';
import login from '../sign-in-sand.json';
import profile from '../profile-mine-sand.json';
import profilePhone from '../profile-phone-sand.json';
import { mountSand, type SandBoard } from './sand-engine';

const sand: Record<string, SandBoard> = { ...boards, ...extra, ...dust, about: about.band, login: login.band, profile: profile.band, 'profile-phone': profilePhone.band };

export type SandName = 'page' | 'page-phone' | 'page-out' | 'home' | 'phone' | 'phone-guest' | 'about' | 'login' | 'profile' | 'profile-phone';
export type SandTone = 'main' | 'side' | 'training';

export const toneColours: Record<SandTone, string> = { main: '#fec400', side: '#8fb08a', training: '#8aa4c0' };

export function Sand({ name, className, tone }: { name: SandName; className?: string; tone?: SandTone }) {
    const ref = useRef<HTMLCanvasElement>(null);
    const board = sand[name]!;
    useLayoutEffect(() => {
        const canvas = ref.current;
        if (!canvas) return;
        const colours = tone ? board.c.map(() => toneColours[tone]) : board.c;
        return mountSand(canvas, board, colours, canvas.closest('[data-px-host]') ?? canvas.parentElement!);
    }, [board, tone]);
    return <canvas ref={ref} className={className} data-sand={name} data-tone={tone} width={board.w} height={board.h} aria-hidden="true" />;
}

export function NoAoHeroSand({ tone, phone, className }: { tone: SandTone; phone: boolean; className?: string }) {
    return <Sand name={phone ? 'phone' : 'home'} tone={tone} className={className} />;
}
