import { useLayoutEffect, useRef } from 'react';
import boards from './particles.json';

type Board = keyof typeof boards;

export function ParticleCanvas({ board }: { board: Board }) {
    const ref = useRef<HTMLCanvasElement>(null);
    useLayoutEffect(() => {
        const canvas = ref.current!;
        const data = boards[board];
        canvas.width = data.w;
        canvas.height = data.h;
        const context = canvas.getContext('2d')!;
        for (let i = 0; i < data.p.length; i += 5) {
            context.fillStyle = data.c[data.p[i + 4]];
            context.globalAlpha = data.p[i + 3] / 100;
            const size = data.p[i + 2] / 10;
            context.fillRect(data.p[i] - size / 2, data.p[i + 1] - size / 2, size, size);
        }
        context.globalAlpha = 1;
    }, [board]);
    return <canvas ref={ref} aria-hidden="true" style={board === 'page' ? { width: 1440, height: 1388 } : undefined} />;
}
