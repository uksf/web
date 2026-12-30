import { useLayoutEffect, useRef } from 'react';

export type LoaderPaint = (g: CanvasRenderingContext2D, time: number, step: number) => void;
export type LoaderScene = (width: number, height: number, seed: number) => LoaderPaint;

const longestStep = 50;

function mountLoader(canvas: HTMLCanvasElement, scene: LoaderScene) {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const g = canvas.getContext('2d');
    if (!g) return undefined;
    const seed = Math.floor(Math.random() * 2147483646) + 1;
    let paint: LoaderPaint | null = null;
    let width = 0;
    let height = 0;
    let ratio = 1;
    let raf = 0;
    let last = 0;
    let time = 0;
    const draw = (step: number) => {
        if (!paint) return;
        g.setTransform(ratio, 0, 0, ratio, 0, 0);
        g.clearRect(0, 0, width, height);
        paint(g, time, step);
    };
    const frame = (now: number) => {
        const step = last ? Math.min(longestStep, now - last) : 0;
        last = now;
        time += step;
        draw(step);
        raf = requestAnimationFrame(frame);
    };
    const fit = new ResizeObserver(() => {
        if (canvas.clientWidth < 2 || canvas.clientHeight < 2) {
            cancelAnimationFrame(raf);
            raf = 0;
            last = 0;
            return;
        }
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        ratio = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        paint = scene(width, height, seed);
        draw(0);
        canvas.dataset.ready = '1';
        if (!still && !raf) raf = requestAnimationFrame(frame);
    });
    fit.observe(canvas);
    return () => { fit.disconnect(); cancelAnimationFrame(raf); };
}

export function LoaderCanvas({ scene, name, className }: { scene: LoaderScene; name: string; className?: string }) {
    const ref = useRef<HTMLCanvasElement>(null);
    useLayoutEffect(() => ref.current ? mountLoader(ref.current, scene) : undefined, [scene]);
    return <canvas ref={ref} className={className} data-loader={name} aria-hidden="true" />;
}
