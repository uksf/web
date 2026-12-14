import { useLayoutEffect, useRef } from 'react';
import sand from './command-requests-sand.json';
import { paintCanvas } from './ui/paint';

export function CommandRequestsSand({ phone, width, height }: { phone: boolean; width: number; height: number }) {
    const ref = useRef<HTMLCanvasElement>(null);
    const key = phone ? 'request-phone' : 'request-page';
    const data = sand[key];
    useLayoutEffect(() => {
        if (ref.current) paintCanvas(ref.current, data);
    }, [data]);
    return <canvas ref={ref} data-sand={key} width={data.w} height={data.h} aria-hidden="true" style={{ width, height }} />;
}
