export interface RuntimeConfig {
    apiUrl: string;
}

export interface ApiError {
    error: string;
    statusCode: number;
    detailCode: number;
    validation: { reports: unknown[] };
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

export type RequestOptions = { handleForbidden?: boolean; bearer?: string };

export class ApiClient {
    constructor(
        readonly apiUrl: string,
        private readonly token: () => string | null,
        private readonly fetcher: typeof fetch = fetch,
        private readonly onUnauthorized: () => void = () => {},
        private readonly onForbidden: () => void = () => {},
        private readonly generation: () => number = () => 0,
        private readonly navigation: () => string = () => ''
    ) {}

    async request<T>(method: string, path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
        const headers: Record<string, string> = {};
        const owned = options.bearer !== undefined;
        const token = owned ? options.bearer : this.token();
        const generation = this.generation();
        const navigation = this.navigation();
        if (token) headers.Authorization = `Bearer ${token}`;
        if (body !== undefined) headers['Content-Type'] = 'application/json';
        let response: Response;
        try {
            response = await this.fetcher(`${this.apiUrl}${path}`, {
                method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) })
            });
        } catch {
            throw this.error('Network error - unable to reach the server', 0);
        }
        const text = await response.text();
        let data: unknown;
        try { data = text ? JSON.parse(text) : undefined; } catch { data = text; }
        if (!response.ok) {
            const current = !owned && this.generation() === generation;
            if (response.status === 401 && current) this.onUnauthorized();
            const sameNavigation = current && this.navigation() === navigation;
            if (response.status === 403 && sameNavigation && options.handleForbidden !== false) this.onForbidden();
            if (data && typeof data === 'object' && 'statusCode' in data) throw data;
            throw this.error(response.statusText || 'Unknown error', response.status);
        }
        return data as T;
    }

    private error(error: string, statusCode: number): ApiError {
        return { error, statusCode, detailCode: 0, validation: { reports: [] } };
    }
}
