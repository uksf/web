import { useLayoutEffect, useRef } from 'react';
import boards from './particles.json';
import { paintCanvas } from './ui/paint';

type Board = keyof typeof boards;

export function ParticleCanvas({ board, frame }: { board: Board; frame?: { width: number; height: number } }) {
    const ref = useRef<HTMLCanvasElement>(null);
    const data = boards[board];
    useLayoutEffect(() => {
        if (ref.current) paintCanvas(ref.current, data);
    }, [board, data]);
    const style = frame ?? (board === 'page' ? { width: 1440, height: 1388 } : undefined);
    return <canvas ref={ref} data-sand={board} width={data.w} height={data.h} aria-hidden="true" style={style} />;
}
