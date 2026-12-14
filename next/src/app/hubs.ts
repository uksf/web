import { useEffect, useRef } from 'react';
import type { Hub } from '../core/hub';
import { useCore } from './core-context';

type Entry = { hub: Hub; count: number };

export class HubRegistry {
    private entries = new Map<string, Entry>();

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

    get size(): number { return this.entries.size; }
}

export type HubHandlers = { [event: string]: (...args: unknown[]) => void };

export function useHub(endpoint: string | null, handlers: HubHandlers, onReconnect?: () => void): void {
    const { hubs } = useCore();
    const latest = useRef({ handlers, onReconnect });
    latest.current = { handlers, onReconnect };
    const events = Object.keys(handlers).sort().join('|');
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
    }, [endpoint, events, hubs]);
}
