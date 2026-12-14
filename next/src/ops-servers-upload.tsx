import { useState, type CSSProperties } from 'react';
import { toggleKeys } from './ops-servers-list';
import { voices } from './ops-servers-npcs-fixture';

export type VoiceSample = { file: string; seconds?: number };
export type UploadDraft = { name: string; sample: VoiceSample; focused?: boolean };

const idRow = { display: 'flex', alignItems: 'center', gap: 10 } as CSSProperties;
const fileText = { display: 'flex', flexDirection: 'column', gap: 2 } as CSSProperties;

export const voiceId = (name: string) => name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

function chooseWav(onChoose: (sample: VoiceSample) => void) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.wav,audio/wav';
    input.onchange = () => {
        const file = input.files?.[0];
        if (file) onChoose({ file: file.name });
    };
    input.click();
}

const bareStyle = { padding: 0 } as CSSProperties;

export function UploadVoice({ draft, bare = false, onCancel, onUpload }: { draft: UploadDraft; bare?: boolean; onCancel: () => void; onUpload: () => void }) {
    const [name, setName] = useState(draft.name);
    const [focused, setFocused] = useState(!!draft.focused);
    const [sample, setSample] = useState(draft.sample);
    const [generate, setGenerate] = useState(true);
    const id = voiceId(name);
    const taken = voices.some(voice => voice.id === id);
    const short = sample.seconds !== undefined && sample.seconds < 3;
    const valid = !!id && !taken && !short;
    const length = sample.seconds !== undefined && !short ? ` · ${sample.seconds} s` : '';
    return <div className={bare ? 'dt4' : 'pn dt4'} style={bare ? bareStyle : undefined} role="form" aria-label="Upload voice">
        <div className="hd"><b>Upload voice</b></div>
        <div className="fx4">
            <div className="fld4"><label htmlFor="ops-voice-name">Name</label><div className={focused ? 'inp4 focus' : 'inp4'}><input id="ops-voice-name" value={name} onChange={event => setName(event.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} /></div></div>
            <div className="fld4"><label>Voice ID</label><div style={idRow}><span className="vid">{id}<i className="mi">content_copy</i></span>{taken ? <span className="err4">Already in use. Pick another name</span> : <span className="ok4">Free to use</span>}</div></div>
            <div className="fld4"><label>Source sample</label><div className="drop4"><i className="mi">audio_file</i><span style={fileText}><b>{`${sample.file}${length}`}</b><small>Drop another WAV to replace it</small></span><span className="f" /><button type="button" className="b2 sm" onClick={() => chooseWav(setSample)}>Choose WAV</button></div>{short ? <span className="err4">{`Too short (${sample.seconds} s). Use 3 to 15 seconds`}</span> : null}</div>
            <ul className="gd4"><li>One speaker, 3 to 15 seconds, no music or background noise</li><li>Read in a calm, neutral voice. The moods add the emotion</li><li>Voices are male. Arma has no female character models</li></ul>
            <span className="chk4" role="checkbox" aria-checked={generate} tabIndex={0} onClick={() => setGenerate(!generate)} onKeyDown={toggleKeys(() => setGenerate(!generate))}><i className="mi">{generate ? 'check_box' : 'check_box_outline_blank'}</i>Generate all five moods after upload</span>
            <div className="ft4"><span className="f" /><button type="button" className="b2" onClick={onCancel}>Cancel</button><button type="button" className={valid ? 'b1' : 'b1 off'} disabled={!valid} onClick={onUpload}><i className="mi">upload</i>Upload</button></div>
        </div>
    </div>;
}
