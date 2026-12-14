import { http, HttpResponse, type RequestHandler } from 'msw';
import { apiUrl } from '../mock-api';
import type { Call } from './servers-fixtures';

type MoodSpec = 'ready' | 'generating' | 'failed' | 'missing';
const moodNames = ['neutral', 'angry', 'afraid', 'sad', 'happy'];

const voice = (voiceId: string, displayName: string, durationMs: number, createdAt: string, moodOf: string | null = null) => ({ id: `id-${voiceId}`, voiceId, displayName, ownerId: 'admin-1', moodOf, durationMs, createdAt });

function family(voiceId: string, name: string, seconds: number | null, created: string, moods: MoodSpec[]) {
    const base = seconds === null ? [] : [voice(voiceId, name, seconds * 1000, created)];
    const variants = moods.flatMap((state, index) => state === 'ready' ? [voice(`${voiceId}_${moodNames[index]}`, `${name} (${moodNames[index]})`, (seconds ?? 9) * 1000 + index * 300, created, voiceId)] : []);
    const pending = moods.some(state => state === 'generating' || state === 'failed');
    const job = pending ? { id: `job-${voiceId}`, baseVoiceId: voiceId, ownerId: 'admin-1', createdAt: created, moods: moods.flatMap((state, index) => state === 'generating' ? [{ mood: moodNames[index], status: 0, error: null }] : state === 'failed' ? [{ mood: moodNames[index], status: 2, error: 'Voice generator offline' }] : []) } : null;
    return { voices: [...base, ...variants], job };
}

const all: MoodSpec[] = ['ready', 'ready', 'ready', 'ready', 'ready'];
export const voiceFamilies = () => [
    family('dmitri', 'Dmitri', 11, '2026-12-10T20:14:00Z', ['ready', 'generating', 'generating', 'failed', 'missing']),
    family('farid', 'Farid', 10.2, '2026-11-28T00:12:00Z', all),
    family('hassan', 'Hassan', 9.6, '2026-11-02T18:40:00Z', all),
    family('radio_operator', 'Radio operator', 6.8, '2026-10-14T21:03:00Z', ['ready', 'missing', 'missing', 'missing', 'missing']),
    family('the_elder', 'The Elder', 12.4, '2026-09-30T19:22:00Z', all),
    family('village_chief', 'village_chief', null, '2026-09-01T10:00:00Z', ['ready', 'ready', 'missing', 'missing', 'missing'])
];

export type NpcsMock = { families?: ReturnType<typeof voiceFamilies>; failGenerate?: boolean; uploadError?: string };

export function npcsHandlers(options: NpcsMock, calls: Call[]): RequestHandler[] {
    const families = options.families ?? voiceFamilies();
    const voices = families.flatMap(item => item.voices);
    const record = async (request: Request, body?: unknown) => { const url = new URL(request.url); calls.push({ method: request.method, path: url.pathname, body }); };
    return [
        http.get(`${apiUrl}/npcvoices`, () => HttpResponse.json(voices)),
        http.get(`${apiUrl}/npcvoices/:id/job`, ({ params }) => HttpResponse.json(families.find(item => item.job?.baseVoiceId === params.id)?.job ?? null)),
        http.get(`${apiUrl}/npcvoices/:id/sample`, () => new HttpResponse(new Uint8Array(44), { headers: { 'content-type': 'audio/wav' } })),
        http.post(`${apiUrl}/npcvoices`, async ({ request }) => {
            const form = await request.formData();
            const entries = Object.fromEntries([...form.entries()].map(([key, value]) => [key, typeof value === 'string' ? value : value.name]));
            await record(request, entries);
            if (options.uploadError) return HttpResponse.json({ error: options.uploadError, statusCode: 400 }, { status: 400 });
            return HttpResponse.json({ id: 'v-new', voiceId: 'sergeant_ivanov', displayName: entries.displayName, ownerId: 'admin-1', moodOf: null, durationMs: 5000, createdAt: '2026-12-12T20:00:00Z' });
        }),
        http.post(`${apiUrl}/npcvoices/:id/generate-moods`, async ({ request }) => {
            await record(request, await request.json());
            if (options.failGenerate) return HttpResponse.json({ error: 'The voice generator is offline', statusCode: 503 }, { status: 503 });
            return HttpResponse.json({ id: 'job', baseVoiceId: 'x', ownerId: 'admin-1', moods: [], createdAt: '' });
        }),
        http.delete(`${apiUrl}/npcvoices/:id`, async ({ request }) => { await record(request); return HttpResponse.json(null); })
    ];
}

export function wav(seconds: number): Buffer {
    const rate = 8000;
    const samples = Math.round(rate * seconds);
    const buffer = Buffer.alloc(44 + samples * 2);
    buffer.write('RIFF', 0);
    buffer.writeUInt32LE(36 + samples * 2, 4);
    buffer.write('WAVEfmt ', 8);
    buffer.writeUInt32LE(16, 16);
    buffer.writeUInt16LE(1, 20);
    buffer.writeUInt16LE(1, 22);
    buffer.writeUInt32LE(rate, 24);
    buffer.writeUInt32LE(rate * 2, 28);
    buffer.writeUInt16LE(2, 32);
    buffer.writeUInt16LE(16, 34);
    buffer.write('data', 36);
    buffer.writeUInt32LE(samples * 2, 40);
    return buffer;
}
