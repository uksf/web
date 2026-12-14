export type MoodState = 'ready' | 'generating' | 'failed' | 'missing';
export type Mood = { name: string; state: MoodState; length?: string; error?: string };
export type Voice = { name: string; id: string; source?: string; moods: Mood[] };

const ready = (name: string, length: string): Mood => ({ name, state: 'ready', length });
const missing = (name: string): Mood => ({ name, state: 'missing' });

export const voices: Voice[] = [
    { name: 'Dmitri', id: 'dmitri', source: '11.0 s · Uploaded 10 Dec · 20:14', moods: [ready('Neutral', '10.6 s'), { name: 'Angry', state: 'generating' }, { name: 'Afraid', state: 'generating' }, { name: 'Sad', state: 'failed', error: 'Voice generator offline' }, missing('Happy')] },
    { name: 'Farid', id: 'farid', source: '10.2 s · Uploaded 28 Nov · 00:12', moods: [ready('Neutral', '10.2 s'), ready('Angry', '11.0 s'), ready('Afraid', '11.4 s'), ready('Sad', '11.8 s'), ready('Happy', '9.9 s')] },
    { name: 'Hassan', id: 'hassan', source: '9.6 s · Uploaded 2 Nov · 18:40', moods: [ready('Neutral', '9.6 s'), ready('Angry', '10.1 s'), ready('Afraid', '10.4 s'), ready('Sad', '10.9 s'), ready('Happy', '9.2 s')] },
    { name: 'Radio operator', id: 'radio_operator', source: '6.8 s · Uploaded 14 Oct · 21:03', moods: [ready('Neutral', '6.9 s'), missing('Angry'), missing('Afraid'), missing('Sad'), missing('Happy')] },
    { name: 'The Elder', id: 'the_elder', source: '12.4 s · Uploaded 30 Sep · 19:22', moods: [ready('Neutral', '12.4 s'), ready('Angry', '12.9 s'), ready('Afraid', '13.1 s'), ready('Sad', '13.8 s'), ready('Happy', '11.7 s')] },
    { name: 'village_chief', id: 'village_chief', moods: [ready('Neutral', '8.8 s'), ready('Angry', '9.1 s'), missing('Afraid'), missing('Sad'), missing('Happy')] },
];

const counts: [MoodState, string, string][] = [['ready', 'r', 'ready'], ['failed', 'x', 'failed'], ['generating', 'g', 'generating'], ['missing', 'm', 'missing']];

export function moodCounts(voice: Voice) {
    return counts.map(([state, className, label]) => ({ className, label, count: voice.moods.filter(mood => mood.state === state).length })).filter(item => item.count);
}

export function needsGeneration(voice: Voice) {
    return !!voice.source && voice.moods.some(mood => mood.state === 'missing' || mood.state === 'failed');
}

export function matchVoices(filter: string) {
    const text = filter.trim().toLowerCase();
    return voices.filter(voice => voice.name.toLowerCase().includes(text) || voice.id.includes(text));
}
