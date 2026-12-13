import { useLayoutEffect, useRef } from 'react';
import boards from './particles.json';
import extra from './sand-extra.json';
import { paintCanvas, type SandBoard } from './ui/paint';

const sand: Record<string, SandBoard> = { ...boards, ...extra };

export function ParticleCanvas({ board, frame }: { board: string; frame?: { width: number; height: number } }) {
    const ref = useRef<HTMLCanvasElement>(null);
    const data = sand[board];
    useLayoutEffect(() => {
        if (ref.current && data) paintCanvas(ref.current, data);
    }, [board, data]);
    const style = frame ?? (board === 'page' ? { width: 1440, height: 1388 } : undefined);
    return <canvas ref={ref} data-sand={board} width={data.w} height={data.h} aria-hidden="true" style={style} />;
}
