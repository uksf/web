import { useId, useState } from 'react';
import { Select } from '../ui/select';
import { channels, messages, type Block } from './channel-fixture';
import type { Layout } from './frame';
import '../ui/admin-channels.css';

function Preview({ content }: { content: string }) {
    const list = messages(content);
    const block = (item: Block, index: number) => item.kind === 'image' ? <div className="dimg" key={index}>{item.name}</div>
        : item.kind === 'heading' ? <h5 key={index}>{item.text}</h5>
            : <p key={index}>{item.parts.map((part, at) => part.kind === 'bold' ? <b key={at}>{part.text}</b> : part.kind === 'link' ? <a href={part.text} key={at}>{part.text}</a> : part.text)}</p>;
    return <div className="csec"><span className="pvh">{`Preview · ${list.length} messages`}</span><div className="dc">{list.map((message, index) => <div className="dm" key={index}><span className="dav">UKSF</span><div><div className="dmn">UKSF Bot <i>APP</i></div><div className="dmb">{message.map(block)}</div></div></div>)}</div></div>;
}

function Input({ label, initial = '' }: { label: string; initial?: string }) {
    const [value, setValue] = useState(initial);
    const id = useId();
    return <div className="cf"><label htmlFor={id}>{label}</label><div className="inp2"><input id={id} className={value ? 'val' : 'ph'} placeholder={label} value={value} onChange={event => setValue(event.target.value)} /></div></div>;
}

const hint = <p className="hint3"><code>---</code> on its own line starts a new message. An image URL on its own shows the image. Wrap links in <code>{'<>'}</code> to stop previews. Mentions never ping</p>;

function Editor({ index }: { index: number }) {
    const channel = channels[index];
    const [content, setContent] = useState(channel.content);
    return <div className="pn cp">
        <div className="cph"><b>{channel.name}</b><span className="f" />{channel.published ? <span className="pill pub"><i className="mi">check</i>{`Published ${channel.published}`}</span> : <span className="pill not"><i className="mi">schedule</i>Not published</span>}</div>
        <div className="kv2"><span>Channel</span><span className="mono">{channel.id}</span><span>Messages</span><span>{channel.published ? messages(channel.content).length : 0}</span></div>
        <Input label="Name" initial={channel.name} />
        <div className="pv"><div className="csec"><span className="pvh">Content</span><textarea className="ta" style={{ minHeight: 304 }} aria-label="Content" value={content} onChange={event => setContent(event.target.value)} /></div><Preview content={content} /></div>
        {hint}
        <div className="btns"><button type="button" className="gb">Save</button><button type="button" className="gd">Save and publish</button><span className="f" /></div>
    </div>;
}

function AddChannel() {
    const [content, setContent] = useState('');
    return <div className="pn cp"><div className="csec"><h4>Add channel</h4><div className="crow"><Input label="Channel ID" /><Input label="Name" /></div><textarea className={content ? 'ta' : 'ta ph3'} placeholder="Content" aria-label="Content" value={content} onChange={event => setContent(event.target.value)} /><div className="btns"><button type="button" className="gd" style={{ opacity: 0.45 }} aria-disabled="true">Add</button></div></div>{hint}</div>;
}

const status = (index: number) => channels[index].published ? `Published ${channels[index].published}` : 'Not published';

export function ChannelsPage({ layout, initial }: { layout: Layout; initial: number | 'add' }) {
    const [selected, setSelected] = useState(initial);
    const names = channels.map(channel => channel.name);
    const list = layout === 'desk'
        ? <div className="pn lt"><div className="add10"><button type="button" onClick={() => setSelected('add')}><i className="mi">add</i>Add channel</button></div>{channels.map((channel, index) => <button type="button" className={index === selected ? 'cla on' : 'cla'} aria-pressed={index === selected} key={channel.name} onClick={() => setSelected(index)}><b>{channel.name}</b><small><span className={channel.published ? 'dot' : 'dot n'} />{status(index)}</small></button>)}{selected === 'add' ? <button type="button" className="cadd on" aria-pressed="true"><i className="mi">add</i>Add channel</button> : null}</div>
        : <div className="pk8">{selected === 'add' ? null : <Select className="sel" value={names[selected]} options={names} onChange={name => setSelected(names.indexOf(name))} label="Channel"><span className="lb">Channel</span><b>{names[selected]}</b><span className="f" /><small>{status(selected)}</small><i className="mi">expand_more</i></Select>}<button type="button" className="add" onClick={() => setSelected('add')}><i className="mi">add</i>Add channel</button></div>;
    return <div className="cl">{list}{selected === 'add' ? <AddChannel /> : <Editor index={selected} key={selected} />}</div>;
}
