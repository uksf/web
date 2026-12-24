export interface RuntimeConfig {
    apiUrl: string;
}

export interface ApiError {
    error: string;
    statusCode: number;
    detailCode: number;
    validation: { reports: unknown[] };
    noReason?: true;
}

export async function loadConfig(fetcher: typeof fetch = fetch): Promise<RuntimeConfig> {
    const response = await fetcher('/settings.json', { cache: 'no-store' });
    if (!response.ok) throw new Error(`Unable to load runtime config: ${response.status}`);
    const config: unknown = await response.json();
    if (!config || typeof config !== 'object' || !('apiUrl' in config) || typeof config.apiUrl !== 'string' || !config.apiUrl) {
        throw new Error('Runtime config must contain apiUrl');
    }
    const devApiUrl = import.meta.env?.DEV ? import.meta.env.VITE_API_URL : undefined;
    return { apiUrl: (devApiUrl || config.apiUrl).replace(/\/$/, '') };
}

export type RequestOptions = { handleForbidden?: boolean; bearer?: string; signal?: AbortSignal; credentials?: RequestCredentials; headers?: Record<string, string> };

function aborted(error: unknown): boolean {
    return typeof error === 'object' && error !== null && (error as { name?: string }).name === 'AbortError';
}

export type FailedRequest = { method: string; path: string; status: number };

export class ApiClient {
    observer: ((failed: FailedRequest) => void) | null = null;

    constructor(
        readonly apiUrl: string,
        private readonly token: () => string | null,
        private readonly fetcher: typeof fetch = fetch,
        private readonly onUnauthorized: () => void = () => {},
        private readonly onForbidden: () => void = () => {},
        private readonly epoch: () => number = () => 0,
        private readonly visit: () => number = () => 0
    ) {}

    async request<T>(method: string, path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
        const response = await this.send(method, path, body, options);
        const text = await response.text();
        options.signal?.throwIfAborted();
        if (!text) return undefined as T;
        try { return JSON.parse(text) as T; } catch { return text as T; }
    }

    async requestBlob(method: string, path: string, options: RequestOptions = {}): Promise<Blob> {
        const response = await this.send(method, path, undefined, options);
        const blob = await response.blob();
        options.signal?.throwIfAborted();
        return blob;
    }

    private async send(method: string, path: string, body?: unknown, options: RequestOptions = {}): Promise<Response> {
        const headers: Record<string, string> = { ...options.headers };
        const owned = options.bearer !== undefined;
        const token = owned ? options.bearer : this.token();
        const sent = token ?? '';
        const stampedEpoch = this.epoch();
        const stampedVisit = this.visit();
        if (token) headers.Authorization = `Bearer ${token}`;
        const form = body instanceof FormData;
        if (body !== undefined && !form) headers['Content-Type'] = 'application/json';
        let response: Response;
        try {
            response = await this.fetcher(`${this.apiUrl}${path}`, {
                method,
                headers,
                ...(body === undefined ? {} : { body: form ? body : JSON.stringify(body) }),
                ...(options.signal ? { signal: options.signal } : {}),
                ...(options.credentials ? { credentials: options.credentials } : {})
            });
        } catch (error) {
            if (options.signal?.aborted || aborted(error)) throw error;
            this.report({ method, path, status: 0 });
            throw this.error('Network error - unable to reach the server', 0);
        }
        options.signal?.throwIfAborted();
        if (!response.ok) {
            this.report({ method, path, status: response.status });
            const text = await response.text();
            options.signal?.throwIfAborted();
            let data: unknown;
            try { data = text ? JSON.parse(text) : undefined; } catch { data = text; }
            const sameEpoch = !owned && this.epoch() === stampedEpoch;
            if (response.status === 401 && sameEpoch && sent !== '' && this.token() === sent) this.onUnauthorized();
            if (response.status === 403 && sameEpoch && this.visit() === stampedVisit && options.handleForbidden !== false) this.onForbidden();
            if (data && typeof data === 'object' && 'statusCode' in data) throw data;
            const reason = data && typeof data === 'object' && 'error' in data && typeof data.error === 'string' ? data.error : '';
            if (reason) throw this.error(reason, response.status);
            throw { ...this.error(response.statusText || 'Unknown error', response.status), noReason: true } satisfies ApiError;
        }
        return response;
    }

    private report(failed: FailedRequest): void {
        try {
            this.observer?.(failed);
        } catch (error) {
            console.error('The API failure observer threw', error);
        }
    }

    private error(error: string, statusCode: number): ApiError {
        return { error, statusCode, detailCode: 0, validation: { reports: [] } };
    }
}
