import { useEffect } from 'react';

export function useScrollToTop(place: string): void {
    useEffect(() => { document.getElementById('main')?.scrollTo(0, 0); }, [place]);
}
