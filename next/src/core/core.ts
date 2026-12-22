import { ApiClient, loadConfig } from './api';
import { Auth } from './auth';
import { createConnection, Hub, type Connection } from './hub';
import { Session } from './session';

export interface CoreEnvironment {
    local: Storage;
    session: Storage;
    currentUrl: () => string;
    navigation?: () => string;
    navigate: (path: string) => void;
    forbidden: () => void;
    fetch: typeof fetch;
    onPopState?: (bump: () => void) => void;
    onStorage?: (listener: (event: StorageEvent) => void) => void;
    connection?: (apiUrl: string, endpoint: string, token: () => string | null) => Connection;
}

export async function createCore(environment: CoreEnvironment) {
    const { apiUrl } = await loadConfig(environment.fetch);
    const session = new Session(environment.session, environment.local);
    const connection = environment.connection ?? createConnection;
    const expired = () => {
        const url = environment.currentUrl();
        if (url && !url.startsWith('/login')) environment.local.setItem('auth_redirect_url', url);
        environment.navigate('/login');
    };
    const unauthorized = () => {
        if (!auth.getSnapshot().account) return;
        auth.logout();
        expired();
    };
    const key = () => (environment.navigation ?? environment.currentUrl)();
    let visits = 0;
    let seen = key();
    const visit = () => {
        const next = key();
        if (next !== seen) {
            seen = next;
            visits++;
        }
        return visits;
    };
    environment.onPopState?.(() => { visits++; seen = key(); });
    const api: ApiClient = new ApiClient(apiUrl, () => session.token, environment.fetch, unauthorized, environment.forbidden, () => auth.epoch, visit);
    const auth: Auth = new Auth(api, session, expired);
    environment.onStorage?.(auth.sharedChanged);
    let accountHub: Hub | undefined;
    let accountId: string | undefined;
    let updateTimer: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
        if (updateTimer !== undefined) clearTimeout(updateTimer);
        updateTimer = setTimeout(() => { void auth.refresh(); }, 500);
    };
    const unsubscribe = auth.subscribe(() => {
        const id = auth.getSnapshot().account?.id;
        if (id === accountId) return;
        if (updateTimer !== undefined) clearTimeout(updateTimer);
        if (accountHub) void accountHub.disconnect();
        accountHub = undefined;
        accountId = id;
        if (id) {
            accountHub = new Hub(connection(apiUrl, `account?userId=${encodeURIComponent(id)}`, () => session.token));
            accountHub.on('ReceiveAccountUpdate', update);
            accountHub.onReconnect(update);
        }
    });
    await auth.refresh();
    return {
        api, auth, session,
        connectHub: (endpoint: string) => new Hub(connection(apiUrl, endpoint, () => session.token)),
        dispose: async () => {
            unsubscribe();
            if (updateTimer !== undefined) clearTimeout(updateTimer);
            if (accountHub) await accountHub.disconnect();
        }
    };
}
