const LOCK = 'uksf-session';
const LOCK_DB = 'uksf-session';
const LOCK_STORE = 'mutex';

let depth = 0;

function aborted(): Error {
    const error = new Error('The operation was aborted');
    error.name = 'AbortError';
    return error;
}

function unavailable(): Error {
    return new Error('Session lock unavailable');
}

function exclusive(run: () => void): void {
    depth++;
    try { run(); } finally { depth--; }
}

function holdStore(signal: AbortSignal | undefined, run: () => void): Promise<void> {
    return new Promise((resolve, reject) => {
        let open: IDBOpenDBRequest;
        try { open = indexedDB.open(LOCK_DB, 1); }
        catch (error) { reject(error instanceof Error ? error : unavailable()); return; }
        let settled = false;
        let tx: IDBTransaction | undefined;
        let cause: unknown;
        const finish = (error?: unknown) => {
            if (settled) return;
            settled = true;
            signal?.removeEventListener('abort', onAbort);
            try { open.result?.close(); } catch { undefined; }
            if (error) reject(error instanceof Error ? error : unavailable());
            else resolve();
        };
        const onAbort = () => {
            try { tx?.abort(); } catch { undefined; }
            finish(aborted());
        };
        signal?.addEventListener('abort', onAbort);
        open.onerror = (event) => { event.preventDefault(); finish(open.error ?? unavailable()); };
        open.onupgradeneeded = () => {
            if (!open.result.objectStoreNames.contains(LOCK_STORE)) open.result.createObjectStore(LOCK_STORE);
        };
        open.onsuccess = () => {
            if (settled) { try { open.result.close(); } catch { undefined; } return; }
            if (signal?.aborted) { finish(aborted()); return; }
            try { tx = open.result.transaction(LOCK_STORE, 'readwrite'); }
            catch (error) { finish(error); return; }
            tx.oncomplete = () => finish();
            tx.onabort = () => finish(cause ?? (signal?.aborted ? aborted() : (tx?.error ?? aborted())));
            tx.onerror = (event) => { event.preventDefault(); finish(cause ?? (signal?.aborted ? aborted() : (tx?.error ?? unavailable()))); };
            const read = tx.objectStore(LOCK_STORE).get(LOCK);
            read.onerror = (event) => { event.preventDefault(); finish(signal?.aborted ? aborted() : (read.error ?? unavailable())); };
            read.onsuccess = () => {
                if (settled || signal?.aborted) { try { tx?.abort(); } catch { finish(aborted()); } return; }
                try { exclusive(run); }
                catch (error) { cause = error; try { tx?.abort(); } catch { finish(error); } }
            };
        };
    });
}

export function inSessionLock(): boolean {
    return depth > 0;
}

export function holdSession(signal: AbortSignal | undefined, run: () => void): Promise<void> {
    if (signal?.aborted) return Promise.reject(aborted());
    if (depth > 0) {
        run();
        return Promise.resolve();
    }
    const locks = globalThis.navigator?.locks;
    if (locks) {
        const callback = () => { if (!signal?.aborted) exclusive(run); };
        const requested = signal ? locks.request(LOCK, { signal }, callback) : locks.request(LOCK, callback);
        return requested.then(() => undefined);
    }
    if (globalThis.indexedDB) return holdStore(signal, run);
    if (globalThis.document) return Promise.reject(unavailable());
    exclusive(run);
    return Promise.resolve();
}
