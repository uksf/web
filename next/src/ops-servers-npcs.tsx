import { useState, type CSSProperties, type ReactNode } from 'react';
import { ConfirmDialog, deleteVoice } from './ops-servers-dialogs';
import { moodCounts, needsGeneration, voices, type Mood, type Voice } from './ops-servers-npcs-fixture';
import { Picker } from './ops-servers-list';
import { UploadVoice, type UploadDraft } from './ops-servers-upload';

const gap = { gap: 8 } as CSSProperties;

export type NpcActions = { onUpload: () => void; onDelete: () => void };

export function VoiceFilter({ value, count, onChange }: { value: string; count: number; onChange: (value: string) => void }) {
    return <div className="mtb"><div className="inp3"><i className="mi">search</i><input className={value ? 'val' : undefined} value={value} placeholder="Filter by name or voice ID" aria-label="Filter voices" onChange={event => onChange(event.target.value)} /></div><span className="cnt4">{`${count} voices`}</span></div>;
}

export const VoiceHint = () => <div className="hint4">Put a voice ID in an NPC's <b>Voice</b> field in 3DEN. Each voice has five moods made from its source sample. The NPC changes mood as the conversation goes</div>;

export function VoiceList({ rows, selected, onUpload }: { rows: Voice[]; selected?: string; onUpload: () => void }) {
    return <div className="pn vl4"><div className="add10"><a href="/ops/npcs/Ops-16-Upload-voice" onClick={event => { event.preventDefault(); onUpload(); }}><i className="mi">add</i>Upload voice</a></div>{rows.map(voice => <a className={voice.id === selected ? 'on' : ''} href={`#voice-${voice.id}`} key={voice.id}><b>{voice.name}</b><small>{voice.id}</small><span className="mw">{moodCounts(voice).map(item => <span className={item.className} key={item.className}>{`${item.count} ${item.label}`}</span>)}</span></a>)}</div>;
}

export function Play({ playing, label, onToggle }: { playing: boolean; label: string; onToggle: () => void }) {
    return <button type="button" className={playing ? 'pl on' : 'pl'} aria-label={playing ? `Stop ${label}` : `Play ${label}`} aria-pressed={playing} onClick={onToggle}><i className="mi">{playing ? 'stop' : 'play_arrow'}</i></button>;
}

const SmallButton = ({ icon, children }: { icon: string; children: ReactNode }) => <button type="button" className="b2 sm"><i className="mi">{icon}</i>{children}</button>;

function MoodActions({ mood, source }: { mood: Mood; source: boolean }) {
    const remove = <button type="button" className="b3" aria-label={`Delete ${mood.name}`}><i className="mi dlx">delete_outline</i></button>;
    if (mood.state === 'ready') return <span className="acts3" style={gap}>{source ? <><SmallButton icon="autorenew">Regenerate</SmallButton><SmallButton icon="upload">Upload own</SmallButton></> : null}{remove}</span>;
    if (mood.state === 'generating') return <span className="acts3" style={gap}><span className="cnt4">Waits for the voice generator</span></span>;
    if (!source) return <span className="acts3" style={gap}><span className="cnt4">Needs a source sample</span></span>;
    return <span className="acts3" style={gap}>{mood.state === 'failed' ? <SmallButton icon="autorenew">Try again</SmallButton> : <SmallButton icon="auto_awesome">Generate</SmallButton>}<SmallButton icon="upload">Upload own</SmallButton></span>;
}

function MoodChip({ mood }: { mood: Mood }) {
    if (mood.state === 'ready') return <span className="mc ready"><i className="mi">check_circle</i>Ready <small>{mood.length}</small></span>;
    if (mood.state === 'generating') return <span className="mc gen"><i className="mi spin">autorenew</i>Generating</span>;
    if (mood.state === 'failed') return <span className="mc fail"><i className="mi">error</i>Failed</span>;
    return <span className="mc miss"><i className="mi">radio_button_unchecked</i>Missing</span>;
}

export function MoodStatus({ mood, bare = false }: { mood: Mood; bare?: boolean }) {
    if (bare) return <MoodChip mood={mood} />;
    return <span><MoodChip mood={mood} />{mood.state === 'failed' ? <span className="err4" style={{ marginLeft: 8 }}>{mood.error}</span> : null}</span>;
}

export function VoiceDetail({ voice, playing: initial, actions }: { voice: Voice; playing?: string; actions: NpcActions }) {
    const [playing, setPlaying] = useState(initial);
    const toggle = (name: string) => setPlaying(playing === name ? undefined : name);
    const ready = voice.moods.filter(mood => mood.state === 'ready').length;
    const source = voice.source
        ? <div className="src4"><Play playing={playing === 'source'} label="source sample" onToggle={() => toggle('source')} /><span>Source sample</span><span className="wave" /><small>{voice.source}</small></div>
        : <div className="src4" style={{ background: 'rgba(232, 181, 64, 0.1)' }}><span className="nsw"><i className="mi">warning</i>No source sample</span><small>It was deleted. Delete these moods or upload the voice again</small></div>;
    return <div className="pn dt4">
        <div className="hd"><b>{voice.name}</b><span className="vid" role="button" tabIndex={0} aria-label={`Copy voice ID ${voice.id}`} onClick={() => navigator.clipboard?.writeText(voice.id)}>{voice.id}<i className="mi">content_copy</i></span><span className="f" />{needsGeneration(voice) ? <button type="button" className="b2"><i className="mi">auto_awesome</i>Generate missing</button> : null}<button type="button" className="b2 warn" onClick={actions.onDelete}><i className="mi">delete</i>Delete voice</button></div>
        {source}
        <div className="sec2"><h4>Moods</h4><small>{`${ready} of 5 ready. A missing mood uses the source sample`}</small></div>
        <div className="ml4">{voice.moods.map(mood => <div key={mood.name}>{mood.state === 'ready' ? <Play playing={playing === mood.name} label={mood.name} onToggle={() => toggle(mood.name)} /> : <span />}<b>{mood.name}</b><MoodStatus mood={mood} /><MoodActions mood={mood} source={!!voice.source} /></div>)}</div>
    </div>;
}

export type NpcsView = { selected?: string; filter?: string; empty?: boolean; playing?: string; error?: boolean; deleting?: boolean; upload?: UploadDraft };

function GenerationError({ onRetry, onClose }: { onRetry: () => void; onClose: () => void }) {
    return <div className="bn" role="alert" style={{ '--c': '#ef8a80' } as CSSProperties}><div className="bh"><i className="mi">error</i><span><b>Mood generation could not start</b> <small>· The voice generator is offline</small></span><span className="f" /><button type="button" className="b2" onClick={onRetry}>Try again</button><button type="button" className="ib3" aria-label="Dismiss" onClick={onClose}><i className="mi">close</i></button></div></div>;
}

function VoicePick({ voice, onUpload }: { voice: Voice; onUpload: () => void }) {
    const ready = voice.moods.filter(mood => mood.state === 'ready').length;
    const items = voices.map(row => ({ key: row.id, label: row.name, note: row.id, href: `#voice-${row.id}` }));
    return <Picker label="Voice" title={voice.name} summary={`${ready} of 5 moods ready`} items={items} add={<a className="add" href="/ops/npcs/Ops-16-Upload-voice" onClick={event => { event.preventDefault(); onUpload(); }}><i className="mi">add</i>Upload voice</a>} />;
}

export function NpcsBody({ spec, actions, compact = false }: { spec: NpcsView; actions: NpcActions; compact?: boolean }) {
    const [filter, setFilter] = useState(spec.filter ?? '');
    const [error, setError] = useState(spec.error);
    const rows = spec.empty ? [] : voices.filter(voice => !filter || voice.name.toLowerCase().includes(filter.toLowerCase()) || voice.id.includes(filter.toLowerCase()));
    const [deleting, setDeleting] = useState(!!spec.deleting);
    const [upload, setUpload] = useState(spec.upload);
    const startUpload = () => setUpload({ name: '', sample: { file: 'No file chosen' } });
    const voice = upload ? undefined : rows.find(item => item.id === spec.selected) ?? rows[0];
    const dialog = voice && deleting ? <ConfirmDialog confirm={deleteVoice(voice.name, voice.id, voice.moods.filter(mood => mood.state === 'ready').length)} onCancel={() => setDeleting(false)} onConfirm={() => { setDeleting(false); actions.onDelete(); }} /> : null;
    const detail = upload ? <UploadVoice draft={upload} onCancel={() => setUpload(undefined)} onUpload={() => { setUpload(undefined); actions.onUpload(); }} />
        : spec.empty
        ? <div className="pn dt4"><div className="emp10"><i className="mi">record_voice_over</i><b>There are no voices yet</b><span>Upload a voice sample to add the first one</span></div></div>
        : voice ? <VoiceDetail voice={voice} playing={spec.playing} actions={{ ...actions, onDelete: () => setDeleting(true) }} key={voice.id} />
        : <div className="pn dt4"><div className="empty3"><i className="mi">search_off</i><b>{`No voices match "${filter}"`}</b><span>Try a name or a voice ID</span></div></div>;
    return <div className="p1body"><div className="rel"><div className="nv"><VoiceFilter value={filter} count={rows.length} onChange={setFilter} /><VoiceHint />{error ? <GenerationError onRetry={() => setError(false)} onClose={() => setError(false)} /> : null}<div className="ld4">{compact && voice ? <VoicePick voice={voice} onUpload={startUpload} /> : <VoiceList rows={rows} selected={voice?.id} onUpload={startUpload} />}{detail}</div></div>{dialog}</div></div>;
}
