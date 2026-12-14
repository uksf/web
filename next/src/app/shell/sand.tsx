import { useLayoutEffect, useRef } from 'react';
import boards from '../../particles.json';
import extra from '../../sand-extra.json';
import { paintCanvas, type SandBoard } from '../../ui/paint';

const sand: Record<string, SandBoard> = { ...boards, ...extra };

export type SandName = 'page' | 'page-phone' | 'page-out' | 'home' | 'phone' | 'phone-guest';

export function Sand({ name, className }: { name: SandName; className?: string }) {
    const ref = useRef<HTMLCanvasElement>(null);
    const board = sand[name]!;
    useLayoutEffect(() => { if (ref.current) paintCanvas(ref.current, board); }, [board]);
    return <canvas ref={ref} className={className} data-sand={name} width={board.w} height={board.h} aria-hidden="true" />;
}
