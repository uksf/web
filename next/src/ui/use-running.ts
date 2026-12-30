import { useCallback, useState } from 'react';

export function useRunning() {
    const [keys, setKeys] = useState<string[]>([]);
    const track = useCallback(<T,>(key: string, work: Promise<T>): Promise<T> => {
        setKeys(current => [...current, key]);
        return work.finally(() => setKeys(current => {
            const index = current.indexOf(key);
            return current.filter((_, position) => position !== index);
        }));
    }, []);
    return { track, running: (key: string) => keys.includes(key), any: (prefix = '') => keys.some(key => key.startsWith(prefix)) };
}
