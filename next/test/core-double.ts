import type { Connection } from '../src/core/hub';

export class MemoryStorage implements Storage {
    private values = new Map<string, string>();
    get length(): number { return this.values.size; }
    clear(): void { this.values.clear(); }
    getItem(key: string): string | null { return this.values.get(key) ?? null; }
    key(index: number): string | null { return [...this.values.keys()][index] ?? null; }
    removeItem(key: string): void { this.values.delete(key); }
    setItem(key: string, value: string): void { this.values.set(key, String(value)); }
}

export class FetchDouble {
    calls: { url: string; init?: RequestInit }[] = [];
    responses: (Response | Error)[] = [];
    fetch: typeof fetch = async (input, init) => {
        const recorded = init ? { ...init } : undefined;
        if (recorded && 'signal' in recorded) delete recorded.signal;
        this.calls.push({ url: String(input), init: recorded });
        const result = this.responses.shift();
        if (!result) throw new Error('No response queued');
        if (result instanceof Error) throw result;
        return result;
    };
    respond(value: unknown, status = 200): void {
        this.responses.push(new Response(value === undefined ? null : JSON.stringify(value), { status }));
    }
}

export class FakeConnection implements Connection {
    started = 0;
    stopped = 0;
    invocations: unknown[][] = [];
    handlers = new Map<string, (...args: unknown[]) => void>();
    reconnect = () => {};
    close = () => {};
    async start(): Promise<void> { this.started++; }
    async stop(): Promise<void> { this.stopped++; }
    on(event: string, callback: (...args: unknown[]) => void): void { this.handlers.set(event, callback); }
    off(event: string, callback: (...args: unknown[]) => void): void { if (this.handlers.get(event) === callback) this.handlers.delete(event); }
    onreconnected(callback: () => void): void { this.reconnect = callback; }
    onclose(callback: () => void): void { this.close = callback; }
    async invoke(method: string, ...args: unknown[]): Promise<unknown> { this.invocations.push([method, ...args]); return 'ok'; }
}
