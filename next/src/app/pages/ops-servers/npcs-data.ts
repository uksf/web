import { useRunning } from '../../../ui/use-running';
import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCore } from '../../core-context';
import type { ApiError } from '../../../core/api';
import { apiKey, isApiError } from '../../query';
import { groupVoices, isGenerating, sampleKey, type Mood, type NpcVoice, type NpcVoiceJob, type VoiceGroup } from './npcs-model';
import { errorText, useTransfer } from './transfer';

export const pollMs = 5000;
type Loaded = { voices: NpcVoice[]; jobs: Record<string, NpcVoiceJob>; unknown: string[] };
type JobRead = { id: string; job: NpcVoiceJob | null; failed: boolean };

const absent = (error: unknown) => isApiError(error) && error.statusCode === 404;

export function useVoices() {
    const { api } = useCore();
    const client = useQueryClient();
    const queryKey = [...apiKey('/npcvoices'), 'jobs'];
    return useQuery<Loaded, ApiError>({
        queryKey,
        staleTime: 0,
        queryFn: async () => {
            const voices = await api.request<NpcVoice[]>('GET', '/npcvoices');
            const previous = client.getQueryData<Loaded>(queryKey)?.jobs ?? {};
            const bases = voices.filter(voice => !voice.moodOf).map(voice => voice.voiceId);
            const read = (id: string): Promise<JobRead> => api.request<NpcVoiceJob | null>('GET', `/npcvoices/${encodeURIComponent(id)}/job`).then(
                job => ({ id, job, failed: false }),
                error => ({ id, job: absent(error) ? null : previous[id] ?? null, failed: !absent(error) }));
            const reads = await Promise.all(bases.map(read));
            const jobs = Object.fromEntries(reads.flatMap(({ id, job }) => job ? [[id, job]] : []));
            return { voices, jobs, unknown: reads.filter(item => item.failed).map(item => item.id) };
        },
        refetchInterval: query => query.state.data && (query.state.data.unknown.length || Object.values(query.state.data.jobs).some(isGenerating)) ? pollMs : false
    });
}

export const groupsOf = (loaded: Loaded): VoiceGroup[] => groupVoices(loaded.voices, loaded.jobs);

export function useSamplePlayer(listed: NpcVoice[]) {
    const transfer = useTransfer();
    const { messages } = useCore();
    const [playing, setPlaying] = useState<string | null>(null);
    const [loading, setLoading] = useState<string | null>(null);
    const audio = useRef<{ element: HTMLAudioElement; url: string } | null>(null);
    const request = useRef(0);
    const stop = () => {
        request.current += 1;
        audio.current?.element.pause();
        if (audio.current) URL.revokeObjectURL(audio.current.url);
        audio.current = null;
        setPlaying(null);
        setLoading(null);
    };
    const listedKeys = listed.map(sampleKey).join('|');
    useEffect(() => {
        if (playing && !listedKeys.split('|').includes(playing)) stop();
    }, [playing, listedKeys]);
    useEffect(() => stop, []);
    const toggle = (voice: NpcVoice) => {
        if (playing === sampleKey(voice)) { stop(); return; }
        stop();
        setPlaying(sampleKey(voice));
        setLoading(sampleKey(voice));
        const ticket = request.current;
        const current = () => ticket === request.current;
        transfer.blob(`/npcvoices/${encodeURIComponent(voice.id)}/sample`).then(blob => {
            if (!current()) return;
            setLoading(null);
            const url = URL.createObjectURL(blob);
            const element = new Audio(url);
            audio.current = { element, url };
            element.onended = () => { if (current()) stop(); };
            element.play().catch(() => { if (current()) stop(); });
        }).catch(() => { if (!current()) return; stop(); messages.failed('The sample could not be loaded'); });
    };
    return { playing, loading, toggle };
}

export type VoiceVerb = 'generate' | 'upload' | 'delete';
const voiceAction = (voiceId: string, action: VoiceVerb, mood = '') => `${voiceId}|${action}|${mood}`;

export function useVoiceActions(refetch: () => void) {
    const { api, messages } = useCore();
    const transfer = useTransfer();
    const { track, running, any } = useRunning();
    const [failure, setFailure] = useState<{ message: string; retry: () => void } | null>(null);
    const generate = (voiceId: string, list: Mood[]): Promise<void> => track(voiceAction(voiceId, 'generate', list[0]), (async () => {
        setFailure(null);
        try {
            await api.request<NpcVoiceJob>('POST', `/npcvoices/${encodeURIComponent(voiceId)}/generate-moods`, { moods: list });
        } catch (error) {
            setFailure({ message: errorText(error, 'Mood generation could not start'), retry: () => void generate(voiceId, list) });
        }
        refetch();
    })());
    const uploadMood = (group: VoiceGroup, mood: Mood, file: File) => track(voiceAction(group.voiceId, 'upload', mood), (async () => {
        const form = new FormData();
        form.append('sample', file, file.name);
        form.append('moodOf', group.voiceId);
        form.append('moodLabel', mood);
        try { await transfer.upload<NpcVoice>('/npcvoices', form); refetch(); } catch (error) { messages.failed(errorText(error, 'Upload failed')); }
    })());
    const remove = async (voice: NpcVoice): Promise<boolean> => {
        const mood = voice.moodOf ? voice.voiceId.slice(voice.moodOf.length + 1) : undefined;
        const request = api.request('DELETE', `/npcvoices/${encodeURIComponent(voice.id)}`);
        const removed = await track(voiceAction(voice.moodOf ?? voice.voiceId, 'delete', mood), request.then(() => true, error => {
            messages.failed(errorText(error, 'The voice could not be deleted'));
            return false;
        }));
        refetch();
        return removed;
    };
    return { running: (voiceId: string, action?: VoiceVerb, mood?: Mood) => action ? running(voiceAction(voiceId, action, mood)) : any(`${voiceId}|`), failure, clearFailure: () => setFailure(null), generate, uploadMood, remove };
}
