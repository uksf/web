import { createContext, useContext, type ReactNode } from 'react';
import type { createCore } from '../core/core';
import type { HubRegistry } from './hubs';
import type { MessageStore } from './messages';

export type Core = Awaited<ReturnType<typeof createCore>>;
export type AppCore = Core & { hubs: HubRegistry; messages: MessageStore };

const CoreContext = createContext<AppCore | null>(null);

export function CoreProvider({ core, children }: { core: AppCore; children: ReactNode }) {
    return <CoreContext.Provider value={core}>{children}</CoreContext.Provider>;
}

export function useCore(): AppCore {
    const core = useContext(CoreContext);
    if (!core) throw new Error('CoreProvider is missing');
    return core;
}
