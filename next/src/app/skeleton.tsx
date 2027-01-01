import { createContext, useContext, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { drawBars } from './skeleton-bars';

const SkeletonContext = createContext(false);

export const useInSkeleton = () => useContext(SkeletonContext);

const filler = 'n'.repeat(90);
const lengths = [0, 3, 1, 5, 2, 4];

export const words = (length: number, index = 0) => filler.slice(0, length + lengths[index % lengths.length]);
export const rows = <T,>(count: number, make: (index: number) => T) => Array.from({ length: count }, (_, index) => make(index));

let waiting: symbol[] = [];
const listeners = new Set<() => void>();
const setWaiting = (next: symbol[]) => { waiting = next; listeners.forEach(listener => listener()); };
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

function useAnnounces(nested: boolean) {
    const [id] = useState(() => Symbol('skeleton'));
    useLayoutEffect(() => {
        if (nested) return;
        setWaiting([...waiting, id]);
        return () => setWaiting(waiting.filter(item => item !== id));
    }, [id, nested]);
    return useSyncExternalStore(subscribe, () => waiting[0] === id);
}

export function Skeleton({ label = 'Loading', children }: { label?: string; children: ReactNode }) {
    const nested = useInSkeleton();
    const announces = useAnnounces(nested);
    const root = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => nested ? undefined : drawBars(root.current!), [nested]);
    const [emptyCache] = useState(() => new QueryClient());
    return <SkeletonContext.Provider value><QueryClientProvider client={emptyCache}>
        <p {...(announces ? { role: 'status', 'aria-label': label } : {})} className="sk-label">{label}</p>
        <div className="sk" ref={root} data-state="loading" aria-busy="true" aria-hidden="true" inert>{children}</div>
    </QueryClientProvider></SkeletonContext.Provider>;
}

export type SkeletonShape = 'list' | 'split' | 'cards' | 'form' | 'lines' | 'board' | 'page';

const lines = (count: number) => <div className="sk-lines">{rows(count, index => <span key={index}>{words(24 + (index * 17) % 40, index)}</span>)}</div>;
const list = (count: number, columns: number) => <div className="sk-panel">{rows(count, row => <div className={`sk-row c${columns}`} key={row}>{rows(columns, column => <span key={column}>{words(10 + (column * 5) % 9, row + column)}</span>)}</div>)}</div>;
const shapes: Record<SkeletonShape, () => ReactNode> = {
    list: () => list(10, 4),
    split: () => <div className="sk-split">{list(10, 1)}<div className="sk-panel sk-detail">{lines(9)}</div></div>,
    cards: () => <div className="sk-cards">{rows(6, index => <div className="sk-panel" key={index}>{lines(3)}</div>)}</div>,
    form: () => <div className="sk-panel sk-form">{rows(6, index => <div key={index}><span>{words(8, index)}</span><i /></div>)}</div>,
    lines: () => lines(4),
    board: () => <><b className="sk-title">{words(9)}</b><div className="sk-board">{rows(5, index => <div className="sk-panel" key={index}>{lines(4)}</div>)}</div></>,
    page: () => <><b className="sk-title">{words(9)}</b>{list(10, 4)}</>
};

export function SkeletonOf({ shape, label }: { shape: SkeletonShape; label?: string }) {
    return <Skeleton label={label}><div className={`sk-shape sk-is-${shape}`}>{shapes[shape]()}</div></Skeleton>;
}
