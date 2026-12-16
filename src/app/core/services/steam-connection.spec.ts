import { describe, it, expect, vi, afterEach } from 'vitest';
import { of, throwError } from 'rxjs';
import { startSteamConnection } from './steam-connection';

describe('startSteamConnection', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('posts the application flag and follows the returned url', () => {
        const assign = vi.fn();
        vi.stubGlobal('window', { location: { origin: 'http://127.0.0.1:4391', assign } });
        const http = { post: vi.fn(() => of({ url: 'http://localhost:5500/steamconnection/challenge/app-1' })) };
        const showError = vi.fn();

        startSteamConnection(http as never, 'http://localhost:5500', true, showError);

        expect(http.post).toHaveBeenCalledWith('http://localhost:5500/steamconnection/start', {
            returnOrigin: 'http://127.0.0.1:4391',
            application: true
        }, { withCredentials: true });
        expect(assign).toHaveBeenCalledWith('http://localhost:5500/steamconnection/challenge/app-1');
        expect(showError).not.toHaveBeenCalled();
    });

    it('shows the API error and does not navigate', () => {
        const assign = vi.fn();
        vi.stubGlobal('window', { location: { origin: 'http://127.0.0.1:4391', assign } });
        const http = { post: vi.fn(() => throwError(() => ({ error: 'Return origin is not allowed' }))) };
        const showError = vi.fn();

        startSteamConnection(http as never, 'http://localhost:5500', false, showError);

        expect(http.post).toHaveBeenCalledWith('http://localhost:5500/steamconnection/start', {
            returnOrigin: 'http://127.0.0.1:4391',
            application: false
        }, { withCredentials: true });
        expect(assign).not.toHaveBeenCalled();
        expect(showError).toHaveBeenCalledWith('Return origin is not allowed');
    });

    it('shows a fallback when the start response has no url', () => {
        const assign = vi.fn();
        vi.stubGlobal('window', { location: { origin: 'http://127.0.0.1:4391', assign } });
        const http = { post: vi.fn(() => of({})) };
        const showError = vi.fn();

        startSteamConnection(http as never, 'http://localhost:5500', false, showError);

        expect(assign).not.toHaveBeenCalled();
        expect(showError).toHaveBeenCalledWith('Steam failed to connect');
    });
});
