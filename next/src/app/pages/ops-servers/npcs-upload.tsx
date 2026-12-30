import { BusyButton } from '../../../ui/busy-button';
import { useState, type CSSProperties, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import { toggleKeys } from './servers-list';
import { voiceSlug, type NpcVoice } from './npcs-model';
import { errorText, useTransfer } from './transfer';
import { VoiceId } from './npcs-detail';

const minSeconds = 3;
const maxSeconds = 15;
const idRow: CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' };
const fileText: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 };

type Sample = { file: File; seconds: number | null; broken: boolean };

function lengthProblem(seconds: number | null) {
    if (seconds === null) return null;
    if (seconds < minSeconds) return `Too short (${seconds.toFixed(1)} s). Use 3 to 15 seconds`;
    if (seconds > maxSeconds) return `Too long (${seconds.toFixed(1)} s). Use 3 to 15 seconds`;
    return null;
}

export type UploadProps = { takenIds: string[]; phone: boolean; onDone: (voice: NpcVoice | null, generate: boolean) => void };

export function UploadVoice({ takenIds, phone, onDone }: UploadProps) {
    const transfer = useTransfer();
    const [name, setName] = useState('');
    const [sample, setSample] = useState<Sample | null>(null);
    const [generate, setGenerate] = useState(true);
    const [pending, setPending] = useState(false);
    const [failure, setFailure] = useState('');
    const id = voiceSlug(name);
    const taken = takenIds.includes(id);
    const problem = sample?.broken ? 'This file is not a playable WAV' : lengthProblem(sample?.seconds ?? null);
    const valid = !!id && !taken && !!sample && sample.seconds !== null && !problem && !pending;
    const choose = (file: File | undefined) => {
        if (!file) return;
        setSample({ file, seconds: null, broken: false });
        setFailure('');
        if (!name) setName(file.name.replace(/\.wav$/i, ''));
        const url = URL.createObjectURL(file);
        const audio = new Audio();
        audio.onloadedmetadata = () => { setSample(current => current?.file === file ? { ...current, seconds: audio.duration } : current); URL.revokeObjectURL(url); };
        audio.onerror = () => { setSample(current => current?.file === file ? { ...current, broken: true } : current); URL.revokeObjectURL(url); };
        audio.src = url;
    };
    const submit = async () => {
        if (!valid || !sample) return;
        setPending(true);
        setFailure('');
        const form = new FormData();
        form.append('sample', sample.file, sample.file.name);
        form.append('displayName', name.trim());
        try {
            onDone(await transfer.upload<NpcVoice>('/npcvoices', form), generate);
        } catch (error) {
            setPending(false);
            setFailure(errorText(error, 'Upload failed'));
        }
    };
    const drop = (event: DragEvent) => { event.preventDefault(); choose(event.dataTransfer?.files?.[0]); };
    const length = sample?.seconds != null && !problem ? ` · ${sample.seconds.toFixed(1)} s` : '';
    const toggle = () => setGenerate(!generate);
    const form = <div className={phone ? 'dt4' : 'pn dt4'} style={phone ? { padding: 0 } : undefined} role="form" aria-label="Upload voice">
        <div className="hd"><b>Upload voice</b></div>
        <div className="fx4">
            <div className="fld4"><label htmlFor="ops-voice-name">Name</label><div className="inp4"><input id="ops-voice-name" value={name} onChange={event => setName(event.target.value)} /></div></div>
            <div className="fld4"><label>Voice ID</label><div style={idRow}>{id
                ? <><VoiceId id={id} />{taken ? <span className="err4">Already in use. Pick another name</span> : <span className="ok4">Free to use</span>}</>
                : <span className="cnt4">Made from the name</span>}</div></div>
            <div className="fld4"><label htmlFor="ops-voice-file">Source sample</label>
                <label className="drop4" onDragOver={event => event.preventDefault()} onDrop={drop}><i className="mi">audio_file</i>
                    <span style={fileText}><b>{sample ? `${sample.file.name}${length}` : 'No file chosen'}</b><small>{sample ? 'Drop another WAV to replace it' : 'Drop a WAV here'}</small></span>
                    <span className="f" /><span className="b2 sm">Choose WAV</span>
                    <input id="ops-voice-file" className="ops-vh" type="file" accept=".wav,audio/wav" onChange={event => { choose(event.target.files?.[0]); event.target.value = ''; }} />
                </label>{problem ? <span className="err4">{problem}</span> : null}</div>
            <ul className="gd4"><li>One speaker, 3 to 15 seconds, no music or background noise</li><li>Read in a calm, neutral voice. The moods add the emotion</li><li>Voices are male. Arma has no female character models</li></ul>
            <span className="chk4" role="checkbox" aria-checked={generate} tabIndex={0} onClick={toggle} onKeyDown={toggleKeys(toggle)}>
                <i className="mi">{generate ? 'check_box' : 'check_box_outline_blank'}</i>Generate all five moods after upload</span>
            {failure ? <span data-feedback-secret className="err4" role="alert">{failure}</span> : null}
            <div className="ft4"><span className="f" /><button type="button" className="b2" onClick={() => onDone(null, false)}>Cancel</button>
                <BusyButton busy={pending} type="button" className={valid || pending ? 'b1' : 'b1 off'} disabled={!valid} onClick={() => void submit()}><i className="mi">upload</i>Upload</BusyButton></div>
        </div>
    </div>;
    if (phone) return <div className="pd4"><Link className="bk4" to="?"><i className="mi">arrow_back</i>NPC voices</Link>{form}</div>;
    return form;
}
