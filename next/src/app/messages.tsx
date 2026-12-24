import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import type { DialogTone } from '../dialog-types';
import { MessageDialog } from '../ui/message-dialog';
import { useCore } from './core-context';
import { isApiError } from './query';

export type Recovery = { label: string; run: () => void; live: () => boolean };
export type MessageOptions = { icon?: string; body?: string; detail?: string; recovery?: Recovery };
export type Message = MessageOptions & { title: string; tone: DialogTone };

export const askAdmin = 'If it fails again, ask an admin';
export function serverSaid(error: unknown, fallback: string): string {
    if (!isApiError(error) || !error.error || error.noReason) return fallback;
    return error.statusCode === 0 ? error.error : `The server said: ${error.error}`;
}

export class MessageStore {
    private message: Message | null = null;
    private listeners = new Set<() => void>();
    getSnapshot = (): Message | null => this.message;
    subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    };
    done(title: string, options: MessageOptions = {}): void { this.set({ icon: 'check_circle', ...options, title, tone: 'gold' }); }
    attention(title: string, options: MessageOptions = {}): void { this.set({ icon: 'info_outline', ...options, title, tone: 'amber' }); }
    failed(title: string, options: MessageOptions = {}): void { this.set({ icon: 'error_outline', ...options, title, tone: 'red' }); }
    close(): void { this.set(null); }
    dropDeadRecovery(): void { if (this.message?.recovery) this.set(this.message); }
    private set(message: Message | null): void {
        this.message = message?.recovery && !message.recovery.live() ? { ...message, recovery: undefined } : message;
        for (const listener of this.listeners) listener();
    }
}

export function useRetry(): (run: () => void) => Recovery {
    const { auth, messages } = useCore();
    const mounted = useRef(false);
    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; messages.dropDeadRecovery(); };
    }, [messages]);
    return useCallback(run => {
        const owner = auth.getSnapshot().account?.id;
        return { label: 'Try again', run, live: () => mounted.current && auth.getSnapshot().account?.id === owner };
    }, [auth]);
}

export function connectionDone(messages: MessageStore, service: string): void {
    messages.done(`${service} connected`, { body: `Your ${service} account is now linked to your UKSF account` });
}

export function connectionFailed(messages: MessageStore, service: string, error: unknown, recovery: Recovery): void {
    messages.failed(`${service} did not connect`, { body: serverSaid(error, `Your account is unchanged. ${askAdmin}`), recovery });
}

export function MessageHost() {
    const { messages } = useCore();
    const message = useSyncExternalStore(messages.subscribe, messages.getSnapshot, messages.getSnapshot);
    if (!message) return null;
    const { title, tone, icon, body, detail, recovery } = message;
    const secret = (text: string | undefined) => text ? <span data-feedback-secret>{text}</span> : undefined;
    return <div className="dialogs app-dialogs"><MessageDialog title={secret(title)} body={secret(body)} detail={secret(detail)} tone={tone} icon={icon} recoveryLabel={recovery?.label} scrim interactive
        onClose={() => messages.close()} onRecovery={() => { messages.close(); if (recovery?.live()) recovery.run(); }} /></div>;
}

export function parentPath(pathname: string): string {
    const parts = pathname.split('/').filter(Boolean);
    return parts.length > 1 ? `/${parts.slice(0, -1).join('/')}` : '/home';
}
