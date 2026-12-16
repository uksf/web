import { ApiClient, loadConfig } from './api';
import { Auth } from './auth';
import { createConnection, Hub, type Connection } from './hub';
import { Session } from './session';

export interface CoreEnvironment {
    local: Storage;
    session: Storage;
    currentUrl: () => string;
    navigate: (path: string) => void;
    forbidden: () => void;
    fetch: typeof fetch;
    connection?: (apiUrl: string, endpoint: string, token: () => string | null) => Connection;
}

export async function createCore(environment: CoreEnvironment) {
    const { apiUrl } = await loadConfig(environment.fetch);
    const session = new Session(environment.session, environment.local);
    let auth: Auth;
    let initializing = true;
    const connection = environment.connection ?? createConnection;
    const api = new ApiClient(apiUrl, () => session.token, environment.fetch, () => {
        const url = environment.currentUrl();
        if (url && !url.startsWith('/login')) environment.local.setItem('auth_redirect_url', url);
        if (!auth.getSnapshot().permissions.includes('UNLOGGED') || (initializing && session.hasToken)) {
            auth.logout();
            environment.navigate('/login');
        }
    }, environment.forbidden, () => environment.currentUrl().split(/[?#]/, 1)[0]);
    auth = new Auth(api, session);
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
    initializing = false;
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
