import type { Page, WebSocketRoute } from '@playwright/test';

const separator = '\u001e';

export class MockHubs {
    private sockets = new Map<string, WebSocketRoute[]>();
    readonly negotiated: string[] = [];

    static endpoint(url: string): string {
        const match = new URL(url).pathname.match(/\/hub\/([^/]+)/);
        return match?.[1] ?? '';
    }

    negotiate(url: string) {
        this.negotiated.push(MockHubs.endpoint(url));
        return { connectionId: 'c1', connectionToken: `t${this.negotiated.length}`, negotiateVersion: 1, availableTransports: [{ transport: 'WebSockets', transferFormats: ['Text', 'Binary'] }] };
    }

    async attach(page: Page, apiUrl: string): Promise<void> {
        const host = new URL(apiUrl).host;
        await page.routeWebSocket(url => url.host === host && url.pathname.startsWith('/hub/'), socket => {
            const endpoint = MockHubs.endpoint(socket.url().replace(/^ws/, 'http'));
            const list = this.sockets.get(endpoint) ?? [];
            list.push(socket);
            this.sockets.set(endpoint, list);
            socket.onMessage(message => {
                if (String(message).includes('"protocol"')) socket.send(`{}${separator}`);
            });
            socket.onClose(() => this.sockets.set(endpoint, (this.sockets.get(endpoint) ?? []).filter(item => item !== socket)));
        });
    }

    connected(endpoint: string): boolean {
        return (this.sockets.get(endpoint) ?? []).length > 0;
    }

    send(endpoint: string, target: string, ...args: unknown[]): void {
        for (const socket of this.sockets.get(endpoint) ?? []) socket.send(`${JSON.stringify({ type: 1, target, arguments: args })}${separator}`);
    }

    drop(endpoint: string): void {
        for (const socket of this.sockets.get(endpoint) ?? []) void socket.close({ code: 1011, reason: 'test drop' });
    }
}
