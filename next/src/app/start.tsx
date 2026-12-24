import type { Root } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AuthProvider } from '../core/auth-context';
import { createCore } from '../core/core';
import { CoreProvider, type AppCore } from './core-context';
import { HubRegistry } from './hubs';
import { forbiddenMessage, MessageStore, parentPath } from './messages';
import { createQueryClient, evictOnIdentityChange } from './query';
import { appRoutes } from './route-table';
import { PageFailed } from './states';
import './shell/shell.css';

export function startApp(root: Root) {
    void document.fonts.load('16px Archivo');
    void document.fonts.load('16px "JetBrains Mono"');
    void document.fonts.load('24px "Material Icons"');
    const router = createBrowserRouter(appRoutes());
    const messages = new MessageStore();
    const queryClient = createQueryClient();

    createCore({
        local: window.localStorage,
        session: window.sessionStorage,
        fetch: window.fetch.bind(window),
        currentUrl: () => window.location.pathname + window.location.search,
        navigation: () => router.state.location.key,
        onPopState: bump => { window.addEventListener('popstate', bump); },
        onStorage: listener => { window.addEventListener('storage', listener); },
        navigate: path => void router.navigate(path),
        forbidden: () => {
            void router.navigate(parentPath(window.location.pathname)).then(() => messages.attention(forbiddenMessage, { icon: 'block' }));
        }
    }).then(core => {
        const app: AppCore = { ...core, hubs: new HubRegistry(core.connectHub), messages };
        evictOnIdentityChange(core.auth, queryClient, () => app.hubs.reset());
        root.render(
            <CoreProvider core={app}>
                <AuthProvider auth={core.auth}>
                    <QueryClientProvider client={queryClient}>
                        <RouterProvider router={router} />
                    </QueryClientProvider>
                </AuthProvider>
            </CoreProvider>
        );
    }, () => {
        root.render(<div className="vh app-shell"><main className="app-main"><PageFailed title="The site did not load" detail="The runtime settings could not be read" /></main></div>);
    });
}
