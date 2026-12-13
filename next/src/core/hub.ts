import { HubConnectionBuilder, HttpTransportType, LogLevel, type HubConnection, type IRetryPolicy } from '@microsoft/signalr';

const delays = [0, 1000, 2000, 5000, 5000, 10000, 10000, 30000];
export const retryPolicy: IRetryPolicy = { nextRetryDelayInMilliseconds: context => delays[context.previousRetryCount] ?? 30000 };

export interface Connection {
    start(): Promise<void>;
    stop(): Promise<void>;
    on(event: string, callback: (...args: unknown[]) => void): void;
    off(event: string, callback: (...args: unknown[]) => void): void;
    onreconnected(callback: () => void): void;
    onclose(callback: () => void): void;
    invoke(method: string, ...args: unknown[]): Promise<unknown>;
}

export function createConnection(apiUrl: string, endpoint: string, token: () => string | null): HubConnection {
    return new HubConnectionBuilder().withUrl(`${apiUrl}/hub/${endpoint}`, {
        accessTokenFactory: () => token() ?? '', transport: HttpTransportType.WebSockets, logger: LogLevel.None
    }).withAutomaticReconnect(retryPolicy).build();
}

export class Hub {
    private disposed = false;
    private timer: ReturnType<typeof setTimeout> | undefined;
    private reconnectHandlers = new Set<() => void>();
    readonly connected: Promise<void>;
    private resolveConnected!: () => void;

    constructor(readonly connection: Connection) {
        this.connected = new Promise(resolve => { this.resolveConnected = resolve; });
        connection.onreconnected(() => this.reconnected());
        connection.onclose(() => { if (!this.disposed) this.schedule(true); });
        this.schedule(false, 0);
    }
    private schedule(reconnect: boolean, delay = 5000): void {
        this.timer = setTimeout(() => {
            this.timer = undefined;
            if (this.disposed) return;
            this.connection.start().then(() => {
                if (this.disposed) { void this.connection.stop(); return; }
                if (reconnect) this.reconnected();
                else this.resolveConnected();
            }).catch(() => { if (!this.disposed) this.schedule(reconnect); });
        }, delay);
    }
    private reconnected(): void { if (!this.disposed) for (const handler of this.reconnectHandlers) handler(); }
    on(event: string, callback: (...args: unknown[]) => void): void { this.connection.on(event, callback); }
    off(event: string, callback: (...args: unknown[]) => void): void { this.connection.off(event, callback); }
    onReconnect(callback: () => void): () => void {
        this.reconnectHandlers.add(callback);
        return () => this.reconnectHandlers.delete(callback);
    }
    invoke(method: string, ...args: unknown[]): Promise<unknown> {
        return this.disposed ? Promise.reject(new Error('Connection is disconnected')) : this.connection.invoke(method, ...args);
    }
    async disconnect(): Promise<void> {
        if (this.disposed) return;
        this.disposed = true;
        if (this.timer !== undefined) clearTimeout(this.timer);
        this.reconnectHandlers.clear();
        await this.connection.stop();
    }
}
