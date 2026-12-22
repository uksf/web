import { useSyncExternalStore } from 'react';
import { MessageDialog } from '../ui/message-dialog';
import { useCore } from './core-context';

export const forbiddenMessage = 'You do not have the permissions needed to view this page';

export class MessageStore {
    private message: string | null = null;
    private listeners = new Set<() => void>();
    getSnapshot = (): string | null => this.message;
    subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    };
    show(message: string): void { this.set(message); }
    close(): void { this.set(null); }
    private set(message: string | null): void {
        this.message = message;
        for (const listener of this.listeners) listener();
    }
}

export function MessageHost() {
    const { messages } = useCore();
    const message = useSyncExternalStore(messages.subscribe, messages.getSnapshot, messages.getSnapshot);
    if (!message) return null;
    return <div className="dialogs app-dialogs"><MessageDialog title={<span data-feedback-secret>{message}</span>} icon="info" scrim interactive onClose={() => messages.close()} /></div>;
}

export function parentPath(pathname: string): string {
    const parts = pathname.split('/').filter(Boolean);
    return parts.length > 1 ? `/${parts.slice(0, -1).join('/')}` : '/home';
}
