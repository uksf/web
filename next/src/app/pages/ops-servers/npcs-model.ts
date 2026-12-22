export type NpcVoice = { id: string; voiceId: string; displayName: string; ownerId: string; moodOf: string | null; durationMs: number; createdAt: string };
export type NpcMoodTask = { mood: string; status: number; error: string | null };
export type NpcVoiceJob = { id: string; baseVoiceId: string; ownerId: string; moods: NpcMoodTask[]; createdAt: string };

export const moods = ['neutral', 'angry', 'afraid', 'sad', 'happy'] as const;
export type Mood = (typeof moods)[number];
export const moodStatus = { pending: 0, ready: 1, failed: 2 } as const;

export type MoodState = 'ready' | 'generating' | 'failed' | 'missing';
export type MoodView = { mood: Mood; variant: NpcVoice | null; state: MoodState; error: string | null };
export type VoiceGroup = { voiceId: string; base: NpcVoice | null; moods: MoodView[] };

function moodView(mood: Mood, variant: NpcVoice | null, job: NpcVoiceJob | undefined): MoodView {
    const task = job?.moods.find(item => item.mood === mood);
    if (task?.status === moodStatus.pending) return { mood, variant, state: 'generating', error: null };
    if (variant) return { mood, variant, state: 'ready', error: null };
    if (task?.status === moodStatus.failed) return { mood, variant, state: 'failed', error: task.error };
    return { mood, variant, state: 'missing', error: null };
}

export function groupName(group: VoiceGroup): string {
    return group.base?.displayName || group.voiceId;
}

export function groupVoices(voices: NpcVoice[], jobs: Record<string, NpcVoiceJob>): VoiceGroup[] {
    const ids = [...new Set(voices.map(voice => voice.moodOf ?? voice.voiceId))];
    return ids.map(voiceId => {
        const variants = voices.filter(voice => voice.moodOf === voiceId);
        return { voiceId, base: voices.find(voice => voice.voiceId === voiceId && !voice.moodOf) ?? null, moods: moods.map(mood => moodView(mood, variants.find(voice => voice.voiceId === `${voiceId}_${mood}`) ?? null, jobs[voiceId])) };
    }).sort((a, b) => groupName(a).localeCompare(groupName(b)));
}

export function matchesFilter(group: VoiceGroup, filter: string): boolean {
    const needle = filter.trim().toLowerCase();
    return !needle || groupName(group).toLowerCase().includes(needle) || group.voiceId.includes(needle);
}

export const sampleKey = (voice: NpcVoice) => `${voice.id}@${voice.createdAt}`;
export const listedSamples = (group: VoiceGroup | undefined): NpcVoice[] => group ? [...(group.base ? [group.base] : []), ...group.moods.flatMap(mood => mood.state === 'ready' && mood.variant ? [mood.variant] : [])] : [];
export const isGenerating = (job: NpcVoiceJob | undefined) => !!job?.moods.some(task => task.status === moodStatus.pending);
export const moodLabel = (mood: string) => mood.charAt(0).toUpperCase() + mood.slice(1);
export const readyCount = (group: VoiceGroup) => group.moods.filter(mood => mood.state === 'ready').length;
export const needsGeneration = (group: VoiceGroup) => !!group.base && group.moods.some(mood => mood.state === 'missing' || mood.state === 'failed');
export const seconds = (voice: NpcVoice) => `${(voice.durationMs / 1000).toFixed(1)} s`;

export function sourceText(voice: NpcVoice): string {
    const at = new Date(voice.createdAt);
    const day = at.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    const time = at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    return `${seconds(voice)} · Uploaded ${day} · ${time}`;
}

const counts: [MoodState, string, string][] = [['ready', 'r', 'ready'], ['failed', 'x', 'failed'], ['generating', 'g', 'generating'], ['missing', 'm', 'missing']];

export function moodCounts(group: VoiceGroup) {
    return counts.map(([state, className, label]) => ({ className, label, count: group.moods.filter(mood => mood.state === state).length })).filter(item => item.count);
}

export const voiceSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

export function deleteVoiceText(group: VoiceGroup) {
    const ready = readyCount(group);
    return { title: `Delete ${groupName(group)}?`, lead: ready ? `Deletes ${groupName(group)} and its ${ready} mood${ready === 1 ? '' : 's'}` : `Deletes ${groupName(group)}`, detail: `NPCs that use ${group.voiceId} fall back to the default voice` };
}
