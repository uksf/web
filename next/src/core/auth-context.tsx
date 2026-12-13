import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import type { Auth, AuthState } from './auth';

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ auth, children }: { auth: Auth; children: ReactNode }) {
    return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}

export function useAuth(): Auth {
    const auth = useContext(AuthContext);
    if (!auth) throw new Error('AuthProvider is missing');
    return auth;
}

export function useAuthState(): AuthState {
    const auth = useAuth();
    return useSyncExternalStore(auth.subscribe, auth.getSnapshot, auth.getSnapshot);
}
