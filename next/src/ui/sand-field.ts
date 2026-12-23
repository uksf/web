import type { SandField } from './site-sand-spec';

function fetchJson<T>(url: string) {
    return fetch(url).then(response => {
        if (!response.ok) throw new Error(`${url} ${response.status}`);
        return response.json() as Promise<T>;
    });
}

let page: Promise<SandField> | null = null;

export function loadPageField() {
    page ??= fetchJson<{ page: SandField }>('/sand-field.json').then(fields => fields.page);
    return page;
}

export type SandFigure = 'about' | 'about-phone' | 'login' | 'profile' | 'profile-phone';

const figures = new Map<SandFigure, Promise<SandField>>();

export function loadSandFigure(name: SandFigure) {
    const known = figures.get(name);
    if (known) return known;
    const loading = fetchJson<SandField>(`/sand/${name}.json`);
    figures.set(name, loading);
    return loading;
}

export function windowField(field: SandField, x: number, y: number, w: number, h: number): SandField {
    const p: number[] = [];
    const n = field.p.length / 5;
    for (let i = 0; i < n; i++) {
        const gx = field.p[i * 5]!;
        const gy = field.p[i * 5 + 1]!;
        if (gx < x || gy < y || gx >= x + w || gy >= y + h) continue;
        p.push(gx - x, gy - y, field.p[i * 5 + 2]!, field.p[i * 5 + 3]!, field.p[i * 5 + 4]!);
    }
    return { w, h, c: field.c, p };
}
