import { useSyncExternalStore } from 'react';
import type { DialogTone } from '../dialog-types';
import { MessageDialog } from '../ui/message-dialog';
import { useCore } from './core-context';

export const forbiddenMessage = 'You do not have the permissions needed to view this page';

export type MessageOptions = { icon?: string; body?: string; detail?: string; recovery?: { label: string; run: () => void } };
export type Message = MessageOptions & { title: string; tone: DialogTone };

export const askAdmin = 'If it fails again, ask an admin';
export const serverSaid = (reason: string | undefined, fallback: string) => reason ? `The server said: ${reason}` : fallback;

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
    private set(message: Message | null): void {
        this.message = message;
        for (const listener of this.listeners) listener();
    }
}

export function connectionDone(messages: MessageStore, service: string): void {
    messages.done(`${service} connected`, { body: `Your ${service} account is now linked to your UKSF account` });
}

export function connectionFailed(messages: MessageStore, service: string, reason: string | undefined, retry: () => void): void {
    messages.failed(`${service} did not connect`, { body: serverSaid(reason, `Your account is unchanged. ${askAdmin}`), recovery: { label: 'Try again', run: retry } });
}

export function MessageHost() {
    const { messages } = useCore();
    const message = useSyncExternalStore(messages.subscribe, messages.getSnapshot, messages.getSnapshot);
    if (!message) return null;
    const { title, tone, icon, body, detail, recovery } = message;
    const secret = (text: string | undefined) => text ? <span data-feedback-secret>{text}</span> : undefined;
    return <div className="dialogs app-dialogs"><MessageDialog title={secret(title)} body={secret(body)} detail={secret(detail)} tone={tone} icon={icon} recoveryLabel={recovery?.label} scrim interactive
        onClose={() => messages.close()} onRecovery={() => { messages.close(); recovery?.run(); }} /></div>;
}

export function parentPath(pathname: string): string {
    const parts = pathname.split('/').filter(Boolean);
    return parts.length > 1 ? `/${parts.slice(0, -1).join('/')}` : '/home';
}
