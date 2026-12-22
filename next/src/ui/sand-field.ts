import type { SandField } from './site-sand-spec';

export type SandFields = { home: SandField; page: SandField };

function addDust(data: SandFields): SandFields {
    const home = data.home;
    const base = home.p;
    const n = base.length / 5;
    const extra = Math.round(n * 0.35);
    const out = new Array<number>(base.length + extra * 5);
    let seed = 9187;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < base.length; i++) out[i] = base[i]!;
    for (let k = 0; k < extra; k++) {
        const src = Math.floor(rand() * n) * 5;
        const j = base.length + k * 5;
        out[j] = base[src]! + (rand() - 0.5) * 26;
        out[j + 1] = base[src + 1]! + (rand() - 0.5) * 26;
        out[j + 2] = 5 + Math.floor(rand() * 4);
        out[j + 3] = 14 + Math.floor(rand() * 4) * 6;
        out[j + 4] = Math.floor(rand() * home.c.length);
    }
    return { ...data, home: { ...home, p: out } };
}

function fetchJson<T>(url: string) {
    return fetch(url).then(response => {
        if (!response.ok) throw new Error(`${url} ${response.status}`);
        return response.json() as Promise<T>;
    });
}

let fields: Promise<SandFields> | null = null;

export function loadSandFields() {
    fields ??= fetchJson<SandFields>('/sand-field.json').then(addDust);
    return fields;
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

export function paintField(field: SandField, colour?: string): SandField {
    return colour ? { ...field, c: field.c.map(() => colour) } : field;
}
