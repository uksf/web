import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useCore } from '../../core-context';
import type { ApiError } from '../../../core/api';
import { apiKey } from '../../query';
import { groupVoices, isGenerating, type Mood, type NpcVoice, type NpcVoiceJob, type VoiceGroup } from './npcs-model';
import { errorText, useTransfer } from './transfer';

export const pollMs = 5000;
type Loaded = { voices: NpcVoice[]; jobs: Record<string, NpcVoiceJob> };

export function useVoices() {
    const { api } = useCore();
    return useQuery<Loaded, ApiError>({
        queryKey: [...apiKey('/npcvoices'), 'jobs'],
        staleTime: 0,
        queryFn: async () => {
            const voices = await api.request<NpcVoice[]>('GET', '/npcvoices');
            const bases = voices.filter(voice => !voice.moodOf).map(voice => voice.voiceId);
            const jobs = await Promise.all(bases.map(id => api.request<NpcVoiceJob | null>('GET', `/npcvoices/${encodeURIComponent(id)}/job`).catch(() => null)));
            return { voices, jobs: Object.fromEntries(jobs.flatMap(job => job ? [[job.baseVoiceId, job]] : [])) };
        },
        refetchInterval: query => query.state.data && Object.values(query.state.data.jobs).some(isGenerating) ? pollMs : false
    });
}

export const groupsOf = (loaded: Loaded): VoiceGroup[] => groupVoices(loaded.voices, loaded.jobs);

export function useSamplePlayer() {
    const transfer = useTransfer();
    const { messages } = useCore();
    const [playing, setPlaying] = useState<string | null>(null);
    const audio = useRef<{ element: HTMLAudioElement; url: string } | null>(null);
    const stop = () => {
        audio.current?.element.pause();
        if (audio.current) URL.revokeObjectURL(audio.current.url);
        audio.current = null;
        setPlaying(null);
    };
    useEffect(() => stop, []);
    const toggle = (voice: NpcVoice) => {
        if (playing === voice.id) { stop(); return; }
        stop();
        setPlaying(voice.id);
        transfer.blob(`/npcvoices/${encodeURIComponent(voice.id)}/sample`).then(blob => {
            const url = URL.createObjectURL(blob);
            const element = new Audio(url);
            audio.current = { element, url };
            element.onended = stop;
            element.play().catch(stop);
        }).catch(() => { stop(); messages.show('The sample could not be loaded'); });
    };
    return { playing, toggle };
}

export function useVoiceActions(refetch: () => void) {
    const { api, messages } = useCore();
    const transfer = useTransfer();
    const [busy, setBusy] = useState<string[]>([]);
    const [failure, setFailure] = useState<{ message: string; retry: () => void } | null>(null);
    const hold = async (id: string, work: () => Promise<unknown>) => {
        setBusy(current => [...current, id]);
        try { await work(); } finally { setBusy(current => current.filter(item => item !== id)); }
    };
    const generate = (voiceId: string, list: Mood[]): Promise<void> => hold(voiceId, async () => {
        setFailure(null);
        try {
            await api.request<NpcVoiceJob>('POST', `/npcvoices/${encodeURIComponent(voiceId)}/generate-moods`, { moods: list });
        } catch (error) {
            setFailure({ message: errorText(error, 'Mood generation could not start'), retry: () => void generate(voiceId, list) });
        }
        refetch();
    });
    const uploadMood = (group: VoiceGroup, mood: Mood, file: File) => hold(group.voiceId, async () => {
        const form = new FormData();
        form.append('sample', file, file.name);
        form.append('moodOf', group.voiceId);
        form.append('moodLabel', mood);
        try { await transfer.upload<NpcVoice>('/npcvoices', form); refetch(); } catch (error) { messages.show(errorText(error, 'Upload failed')); }
    });
    const remove = (voice: NpcVoice) => hold(voice.voiceId, async () => {
        try { await api.request('DELETE', `/npcvoices/${encodeURIComponent(voice.id)}`); } catch { messages.show('The voice could not be deleted'); }
        refetch();
    });
    return { busy, failure, clearFailure: () => setFailure(null), generate, uploadMood, remove };
}
