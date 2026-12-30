import type { VoiceVerb } from './npcs-data';
import { BusyButton } from '../../../ui/busy-button';
import { useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useEscape } from './dialogs';
import { groupName, moodCounts, moodLabel, needsGeneration, readyCount, sampleKey, seconds, sourceText, type Mood, type MoodView, type NpcVoice, type VoiceGroup } from './npcs-model';

export type VoiceActions = { canManage: boolean; busy: boolean; running: (action: VoiceVerb, mood?: Mood) => boolean; playing: string | null; loading: string | null;
    onPlay: (voice: NpcVoice) => void; onGenerate: (moods: Mood[]) => void; onUploadMood: (mood: Mood, file: File) => void;
    onDeleteVoice: () => void; onDeleteMood: (mood: MoodView) => void };
type MoodAction = { verb: VoiceVerb; label: string; icon: string; run: () => void };

export function Play({ voice, label, playing, loading, onPlay }: { voice: NpcVoice; label: string; playing: string | null; loading: string | null; onPlay: (voice: NpcVoice) => void }) {
    const on = playing === sampleKey(voice);
    const verb = on ? 'Stop' : 'Play';
    return <button type="button" className={on ? 'pl on' : 'pl'} aria-label={`${verb} ${label}`} data-tip={verb}
        aria-pressed={on} aria-busy={loading === sampleKey(voice) || undefined} onClick={() => onPlay(voice)}><i className="mi">{on ? 'stop' : 'play_arrow'}</i></button>;
}

export function MoodSummary({ group }: { group: VoiceGroup }) {
    return <span className="mw">{moodCounts(group).map(item => <span className={item.className} key={item.className}>{`${item.count} ${item.label}`}</span>)}</span>;
}

export function VoiceId({ id }: { id: string }) {
    const [copied, setCopied] = useState(false);
    const copy = () => { void navigator.clipboard?.writeText(id); setCopied(true); window.setTimeout(() => setCopied(false), 1500); };
    return <button type="button" className="vid" aria-label={copied ? `Copied ${id}` : `Copy voice ID ${id}`} onClick={copy}>{id}<i className="mi">{copied ? 'check' : 'content_copy'}</i></button>;
}

function MoodChip({ mood }: { mood: MoodView }) {
    if (mood.state === 'ready') return <span className="mc ready"><i className="mi">check_circle</i>Ready {mood.variant ? <small>{seconds(mood.variant)}</small> : null}</span>;
    if (mood.state === 'generating') return <span className="mc gen"><i className="mi spin">autorenew</i>Generating</span>;
    if (mood.state === 'failed') return <span className="mc fail"><i className="mi">error</i>Failed</span>;
    return <span className="mc miss"><i className="mi">radio_button_unchecked</i>Missing</span>;
}

function moodActions(mood: MoodView, source: boolean, actions: VoiceActions, upload: (mood: Mood) => void): MoodAction[] | string {
    if (mood.state === 'generating') return 'Waits for the voice generator';
    if (!actions.canManage) return '';
    const own = { verb: 'upload' as const, label: 'Upload own', icon: 'upload', run: () => upload(mood.mood) };
    const remove = { verb: 'delete' as const, label: 'Delete', icon: 'delete_outline', run: () => actions.onDeleteMood(mood) };
    if (mood.state === 'ready') return source ? [{ verb: 'generate', label: 'Regenerate', icon: 'autorenew', run: () => actions.onGenerate([mood.mood]) }, own, remove] : [remove];
    if (!source) return 'Needs a source sample';
    return [{ verb: 'generate', label: mood.state === 'failed' ? 'Try again' : 'Generate', icon: mood.state === 'failed' ? 'autorenew' : 'auto_awesome', run: () => actions.onGenerate([mood.mood]) }, own];
}

function RowActions({ list, mood, actions }: { list: MoodAction[] | string; mood: MoodView; actions: VoiceActions }) {
    if (typeof list === 'string') return <span className="acts3" style={{ gap: 8 }}>{list ? <span className="cnt4">{list}</span> : null}</span>;
    return <span className="acts3" style={{ gap: 8 }}>{list.map(action => action.label === 'Delete'
        ? <BusyButton busy={actions.busy} spin={actions.running(action.verb, mood.mood)} type="button" className="b3 icb" aria-label={`Delete ${moodLabel(mood.mood)}`}
            key={action.label} onClick={action.run} data-tip="Delete"><i className="mi dlx">delete_outline</i></BusyButton>
        : <BusyButton busy={actions.busy} spin={actions.running(action.verb, mood.mood)} type="button" className="b2 sm" key={action.label} onClick={action.run}><i className="mi">{action.icon}</i>{action.label}</BusyButton>)}</span>;
}

const verbs: VoiceVerb[] = ['generate', 'upload', 'delete'];

function RowMenu({ list, mood, actions }: { list: MoodAction[] | string; mood: MoodView; actions: VoiceActions }) {
    const [open, setOpen] = useState(false);
    const label = `${moodLabel(mood.mood)} actions`;
    const spin = verbs.some(verb => actions.running(verb, mood.mood));
    return <><BusyButton busy={actions.busy} spin={spin} type="button" className="ib3 icb lg" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}><i className="mi">more_vert</i></BusyButton>
        {open ? <PhoneMenu label={label} list={list} onClose={() => setOpen(false)} /> : null}</>;
}

function PhoneMenu({ label, list, onClose }: { label: string; list: MoodAction[] | string; onClose: () => void }) {
    useEscape(onClose);
    return <div className="dd" role="menu" aria-label={label} style={{ left: 'auto', right: 6, top: 50 }}>{typeof list === 'string' || !list.length ? <div className="more">{typeof list === 'string' && list ? list : 'Nothing to do'}</div>
        : list.map(action => <button type="button" className="o" role="menuitem" key={action.label} onClick={() => { onClose(); action.run(); }}>{action.label}</button>)}</div>;
}

export function VoiceDetail({ group, actions, phone }: { group: VoiceGroup; actions: VoiceActions; phone: boolean }) {
    const picker = useRef<HTMLInputElement>(null);
    const [target, setTarget] = useState<Mood | null>(null);
    const upload = (mood: Mood) => { setTarget(mood); picker.current?.click(); };
    const base = group.base;
    const ready = readyCount(group);
    const name = groupName(group);
    const generate = needsGeneration(group) && actions.canManage
        ? <BusyButton busy={actions.busy} spin={actions.running('generate')} type="button" className="b2" onClick={() => actions.onGenerate([])}><i className="mi">auto_awesome</i>Generate missing</BusyButton>
        : null;
    const remove = base && actions.canManage ? phone
        ? <BusyButton busy={actions.busy} spin={actions.running('delete')} type="button" className="b3 icb lg" style={{ flex: '0 0 auto' }}
            aria-label={`Delete ${name}`} onClick={actions.onDeleteVoice} data-tip="Delete"><i className="mi dlx">delete_outline</i></BusyButton>
        : <BusyButton busy={actions.busy} spin={actions.running('delete')} type="button" className="b2 warn" onClick={actions.onDeleteVoice}><i className="mi">delete</i>Delete voice</BusyButton>
        : null;
    const source = base
        ? <div className="src4"><Play voice={base} label="source sample" playing={actions.playing} loading={actions.loading} onPlay={actions.onPlay} />{phone ? null : <span>Source sample</span>}
            <span className="wave" /><small>{phone ? seconds(base) : sourceText(base)}</small></div>
        : <div className="src4 nsrc"><span className="nsw"><i className="mi">warning</i>No source sample</span><small>It was deleted. Delete these moods or upload the voice again</small></div>;
    const input = <input ref={picker} type="file" accept="audio/wav,.wav" className="ops-vh" tabIndex={-1} aria-label="Mood recording"
        onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file && target) actions.onUploadMood(target, file); setTarget(null); }} />;
    const play = (mood: MoodView): ReactNode => mood.state === 'ready' && mood.variant ? <Play voice={mood.variant} label={moodLabel(mood.mood)} playing={actions.playing} loading={actions.loading} onPlay={actions.onPlay} /> : <span />;
    if (phone) return <div className="pd4" data-testid="voice-detail"><Link className="bk4" to="?"><i className="mi">arrow_back</i>NPC voices</Link>
        <div className="hd"><b>{name}</b><VoiceId id={group.voiceId} /></div>
        {source}{generate || remove ? <div className="acts">{generate}{remove}</div> : null}
        <div className="sec2"><h4>Moods</h4><small>{`${ready} of 5 ready`}</small></div>
        <div className="pm4">{group.moods.map(mood => <div className="lrow s74 p57" key={mood.mood} style={{ position: 'relative' }}>{play(mood)}<span className="t"><b>{moodLabel(mood.mood)}</b><MoodChip mood={mood} /></span>
            <RowMenu list={moodActions(mood, !!base, actions, upload)} mood={mood} actions={actions} /></div>)}</div>{input}</div>;
    return <div className="pn dt4" data-testid="voice-detail"><div className="hd"><b>{name}</b><VoiceId id={group.voiceId} /><span className="f" />{generate}{remove}</div>{source}
        <div className="sec2"><h4>Moods</h4><small>{`${ready} of 5 ready. A missing mood uses the source sample`}</small></div>
        <div className="ml4">{group.moods.map(mood => <div className="lrow s74" key={mood.mood}>{play(mood)}<b>{moodLabel(mood.mood)}</b>
            <span><MoodChip mood={mood} />{mood.state === 'failed' && mood.error ? <span data-feedback-secret className="err4" style={{ marginLeft: 8 }}>{mood.error}</span> : null}</span>
            <RowActions list={moodActions(mood, !!base, actions, upload)} mood={mood} actions={actions} /></div>)}</div>
            {input}</div>;
}
