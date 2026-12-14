import { Help, StepHead } from './apply-fields';
import { Select } from './ui/select';

const name = <><span className="f">Tom Mercer</span><i className="mi">expand_more</i></>;

export function TeamSpeak({ onSubmit }: { onSubmit: () => void }) {
    return <div className="fc"><StepHead step="Step 4 of 5 · TeamSpeak, 1 of 3" next="Next: Steam" bar="63%" title="Connect TeamSpeak" lead="Connect the three platforms we use, so your recruitment officer can reach you" /><section className="pn frm"><div className="tx"><p>Join our TeamSpeak server at <a href="ts3server://uk-sf.co.uk">uk-sf.co.uk</a></p><p>When you press Request Code, we send a code to you in TeamSpeak</p><p className="warn">Select your own name from the list, or the code goes to someone else</p></div><div className="acts" style={{ alignItems: 'flex-end' }}><div className="fld" style={{ flex: 1 }}><label>TeamSpeak name</label><Select className="inp" label="TeamSpeak name" value="Tom Mercer" onChange={() => undefined} options={[{ value: 'Tom Mercer', label: 'Tom Mercer', content: name }]} /></div><button type="button" className="btn" onClick={onSubmit}>Request Code</button></div></section><Help /></div>;
}
