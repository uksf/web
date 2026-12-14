import { useState, type CSSProperties } from 'react';
import { ConfirmDialog, deleteVoice } from './ops-servers-dialogs';
import { MoodStatus, Play, type NpcsView } from './ops-servers-npcs';
import { matchVoices, moodCounts, needsGeneration, voices, type Mood, type Voice } from './ops-servers-npcs-fixture';
import { UploadVoice } from './ops-servers-upload';

const route = (id: string) => `/ops/npcs/${id}`;
const autoWidth = { width: 'auto' } as CSSProperties;
const menuAnchor = { position: 'relative' } as CSSProperties;

const MoodSummary = ({ voice }: { voice: Voice }) => <span className="mw">{moodCounts(voice).map(item => <span className={item.className} key={item.className}>{`${item.count} ${item.label}`}</span>)}</span>;

function PhoneVoices() {
    const [filter, setFilter] = useState('');
    const rows = matchVoices(filter);
    return <div className="qo"><div className="ph4"><div className="inp3" style={autoWidth}><i className="mi">search</i><input className={filter ? 'val' : undefined} value={filter} placeholder="Filter by name or voice ID" aria-label="Filter voices" onChange={event => setFilter(event.target.value)} /></div><div className="mtb"><span className="cnt4">{`${rows.length} voices`}</span><span className="f" /><a className="b1" href={route('Mobile-91-Phone-Upload-voice')}><i className="mi">add</i>Upload voice</a></div><div className="hint4">Put a voice ID in an NPC's <b>Voice</b> field in 3DEN. Each voice has five moods made from its source sample. The NPC changes mood as the conversation goes</div><div className="pl4">{rows.map(voice => <a href={`#voice-${voice.id}`} key={voice.id}><b>{voice.name}</b><small>{voice.id}</small><MoodSummary voice={voice} /></a>)}</div></div></div>;
}

function moodActions(mood: Mood, source: boolean) {
    if (mood.state === 'ready') return source ? ['Regenerate', 'Upload own', 'Delete'] : ['Delete'];
    if (mood.state === 'generating') return [];
    if (!source) return [];
    return [mood.state === 'failed' ? 'Try again' : 'Generate', 'Upload own'];
}

function MoodRow({ mood, source, playing, onPlay }: { mood: Mood; source: boolean; playing: boolean; onPlay: () => void }) {
    const [open, setOpen] = useState(false);
    const actions = moodActions(mood, source);
    const menu = open ? <div className="dd" role="menu" aria-label={`${mood.name} actions`} style={{ left: 'auto', right: 6, top: 50 }}>{actions.length ? actions.map(action => <button type="button" className="o" role="menuitem" key={action} onClick={() => setOpen(false)}>{action}</button>) : <div className="more">Waits for the voice generator</div>}</div> : null;
    return <div style={open ? menuAnchor : undefined}>{mood.state === 'ready' ? <Play playing={playing} label={mood.name} onToggle={onPlay} /> : <span />}<span className="t"><b>{mood.name}</b><MoodStatus mood={mood} bare /></span><button type="button" className="ib3" aria-label={`${mood.name} actions`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}><i className="mi">more_vert</i></button>{menu}</div>;
}

function PhoneVoice({ voice }: { voice: Voice }) {
    const [playing, setPlaying] = useState<string>();
    const [deleting, setDeleting] = useState(false);
    const toggle = (name: string) => setPlaying(playing === name ? undefined : name);
    const ready = voice.moods.filter(mood => mood.state === 'ready').length;
    const dialog = deleting ? <ConfirmDialog confirm={deleteVoice(voice.name, voice.id, ready)} onCancel={() => setDeleting(false)} onConfirm={() => setDeleting(false)} /> : null;
    return <div className="qo"><div className="pd4"><a className="bk4" href={route('Mobile-89-Phone-NPCs')}><i className="mi">arrow_back</i>NPC voices</a><div className="hd"><b>{voice.name}</b><span className="vid" role="button" tabIndex={0} aria-label={`Copy voice ID ${voice.id}`} onClick={() => navigator.clipboard?.writeText(voice.id)}>{voice.id}<i className="mi">content_copy</i></span></div>
        <div className="src4"><Play playing={playing === 'source'} label="source sample" onToggle={() => toggle('source')} /><span className="wave" /><small>{voice.source?.split(' · ')[0]}</small></div>
        <div className="acts">{needsGeneration(voice) ? <button type="button" className="b2"><i className="mi">auto_awesome</i>Generate missing</button> : null}<button type="button" className="b3" style={{ flex: '0 0 auto' }} aria-label={`Delete ${voice.name}`} onClick={() => setDeleting(true)}><i className="mi dlx">delete_outline</i></button></div>
        <div className="sec2"><h4>Moods</h4><small>{`${ready} of 5 ready`}</small></div>
        <div className="pm4">{voice.moods.map(mood => <MoodRow mood={mood} source={!!voice.source} playing={playing === mood.name} onPlay={() => toggle(mood.name)} key={mood.name} />)}</div>
    </div>{dialog}</div>;
}

function PhoneUpload({ spec }: { spec: NpcsView }) {
    return <div className="qo"><div className="pd4"><a className="bk4" href={route('Mobile-89-Phone-NPCs')}><i className="mi">arrow_back</i>NPC voices</a><UploadVoice draft={spec.upload ?? { name: '', sample: { file: 'No file chosen' } }} bare onCancel={() => {}} onUpload={() => {}} /></div></div>;
}

export function PhoneNpcsBody({ spec }: { spec: NpcsView }) {
    if (spec.upload) return <PhoneUpload spec={spec} />;
    const voice = voices.find(item => item.id === spec.selected);
    return voice ? <PhoneVoice voice={voice} /> : <PhoneVoices />;
}
