import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { Hub } from '../core/hub';
import { useCore } from './core-context';
import { useInSkeleton } from './skeleton';

type Entry = { hub: Hub; count: number };

export class HubRegistry {
    private entries = new Map<string, Entry>();
    private listeners = new Set<() => void>();
    private version = 0;

    constructor(private readonly connect: (endpoint: string) => Hub) {}

    acquire(endpoint: string): { hub: Hub; release: () => void } {
        let entry = this.entries.get(endpoint);
        if (!entry) {
            entry = { hub: this.connect(endpoint), count: 0 };
            this.entries.set(endpoint, entry);
        }
        entry.count++;
        const held = entry;
        let released = false;
        return {
            hub: held.hub,
            release: () => {
                if (released) return;
                released = true;
                held.count--;
                if (held.count > 0 || this.entries.get(endpoint) !== held) return;
                this.entries.delete(endpoint);
                void held.hub.disconnect();
            }
        };
    }

    reset(): void {
        const held = [...this.entries.values()];
        this.entries.clear();
        this.version++;
        for (const entry of held) void entry.hub.disconnect();
        for (const listener of this.listeners) listener();
    }
    subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    };
    getVersion = (): number => this.version;

    get size(): number { return this.entries.size; }
}

export type HubHandlers = { [event: string]: (...args: unknown[]) => void };

export function useHub(wanted: string | null, handlers: HubHandlers, onReconnect?: () => void): void {
    const { hubs } = useCore();
    const endpoint = useInSkeleton() ? null : wanted;
    const latest = useRef({ handlers, onReconnect });
    latest.current = { handlers, onReconnect };
    const events = Object.keys(handlers).sort().join('|');
    const version = useSyncExternalStore(hubs.subscribe, hubs.getVersion);
    useEffect(() => {
        if (!endpoint) return;
        const { hub, release } = hubs.acquire(endpoint);
        const bound = events.split('|').filter(Boolean).map(event => {
            const callback = (...args: unknown[]) => latest.current.handlers[event]?.(...args);
            hub.on(event, callback);
            return [event, callback] as const;
        });
        const stopReconnect = hub.onReconnect(() => latest.current.onReconnect?.());
        return () => {
            for (const [event, callback] of bound) hub.off(event, callback);
            stopReconnect();
            release();
        };
    }, [endpoint, events, hubs, version]);
}
