import { useEffect, useState } from 'react';
import { useAcquiredHub } from './servers-data';

export type LogStream = { lines: string[]; complete: boolean };

export function useLogStream(serverId: string, source: string): LogStream {
    const hub = useAcquiredHub('servers');
    const [stream, setStream] = useState<LogStream>({ lines: [], complete: false });
    useEffect(() => {
        if (!hub || !source) return;
        let live = true;
        const mine = (id: unknown, from: unknown) => live && id === serverId && from === source;
        const content = (id: unknown, from: unknown, lines: unknown, start: unknown, complete: unknown) => {
            if (!mine(id, from) || !Array.isArray(lines)) return;
            const chunk = lines.map(String);
            setStream(current => ({ lines: Number(start) === 0 ? chunk : [...current.lines, ...chunk], complete: complete === true }));
        };
        const append = (id: unknown, from: unknown, lines: unknown) => {
            if (!mine(id, from) || !Array.isArray(lines)) return;
            const chunk = lines.map(String);
            setStream(current => ({ ...current, lines: [...current.lines, ...chunk] }));
        };
        const subscribe = () => {
            setStream({ lines: [], complete: false });
            void hub.connected.then(() => live ? hub.invoke('SubscribeToLog', serverId, source) : undefined).catch(() => undefined);
        };
        hub.on('ReceiveLogContent', content);
        hub.on('ReceiveLogAppend', append);
        const stopReconnect = hub.onReconnect(subscribe);
        subscribe();
        return () => {
            live = false;
            hub.off('ReceiveLogContent', content);
            hub.off('ReceiveLogAppend', append);
            stopReconnect();
            void hub.invoke('UnsubscribeFromLog', serverId, source).catch(() => undefined);
        };
    }, [hub, serverId, source]);
    return stream;
}
