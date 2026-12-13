import { ApiClient, loadConfig } from './api';
import { Auth } from './auth';
import { createConnection, Hub } from './hub';
import { Session } from './session';

export interface CoreEnvironment {
    local: Storage;
    session: Storage;
    currentUrl: () => string;
    navigate: (path: string) => void;
    forbidden: () => void;
    fetch: typeof fetch;
}

export async function createCore(environment: CoreEnvironment) {
    const { apiUrl } = await loadConfig(environment.fetch);
    const session = new Session(environment.session, environment.local);
    let auth: Auth;
    const api = new ApiClient(apiUrl, () => session.token, environment.fetch, () => {
        const url = environment.currentUrl();
        if (url && !url.startsWith('/login')) environment.local.setItem('auth_redirect_url', url);
        auth.logout();
        environment.navigate('/login');
    }, environment.forbidden);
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
            accountHub = new Hub(createConnection(apiUrl, `account?userId=${encodeURIComponent(id)}`, () => session.token));
            accountHub.on('ReceiveAccountUpdate', update);
            accountHub.onReconnect(update);
        }
    });
    await auth.refresh();
    return {
        api, auth, session,
        connectHub: (endpoint: string) => new Hub(createConnection(apiUrl, endpoint, () => session.token)),
        dispose: async () => {
            unsubscribe();
            if (updateTimer !== undefined) clearTimeout(updateTimer);
            if (accountHub) await accountHub.disconnect();
        }
    };
}
