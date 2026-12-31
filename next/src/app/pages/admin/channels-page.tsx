import { BusyButton } from '../../../ui/busy-button';
import { useId, useState } from 'react';
import { Select } from '../../../ui/select';
import type { ApiError } from '../../../core/api';
import { useCore } from '../../core-context';
import { useApiQuery, useSetApiData } from '../../query';
import { rows, words } from '../../skeleton';
import { QueryView } from '../../states';
import { AdminPage, useLayout } from './admin-layout';
import { messages, type Block } from './channel-markup';
import { longDate } from './format';
import '../../../ui/admin-channels.css';

export type ChannelContent = { id: string; channelId: string; name: string; content: string; messageIds: string[]; publishedAt: string | null };
type ChannelRequest = { channelId: string; name: string; content: string };

const path = '/discord/channelContents';

function Preview({ content }: { content: string }) {
    const list = messages(content);
    const block = (item: Block, index: number) => item.kind === 'image' ? <div className="dimg" key={index}>{item.name}</div>
        : item.kind === 'heading' ? <h5 key={index}>{item.text}</h5>
            : <p key={index}>{item.parts.map((part, at) => part.kind === 'bold' ? <b key={at}>{part.text}</b> : part.kind === 'link' ? <a href={part.text} target="_blank" rel="noreferrer" key={at}>{part.text}</a> : part.text)}</p>;
    return <div className="csec"><span className="pvh">{`Preview · ${list.length} messages`}</span><div className="dc">{list.map((message, index) => <div className="dm" key={index}><span className="dav">UKSF</span><div><div className="dmn">UKSF Bot <i>APP</i></div><div className="dmb">{message.map(block)}</div></div></div>)}</div></div>;
}

function Input({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
    const id = useId();
    return <div className="cf"><label htmlFor={id}>{label}</label><div className="inp2"><input id={id} className={value ? 'val' : 'ph'} placeholder={label} value={value} onChange={event => onChange(event.target.value)} /></div></div>;
}

const hint = <p className="hint3"><code>---</code> on its own line starts a new message. An image URL on its own shows the image. Wrap links in <code>{'<>'}</code> to stop previews. Mentions never ping</p>;

function useSend() {
    const { api, messages: dialog } = useCore();
    const [action, setAction] = useState('');
    const send = async (key: string, steps: () => Promise<void>, done?: string) => {
        setAction(key);
        try { await steps(); if (done) dialog.done(done); } catch (error) { dialog.failed((error as ApiError).error || 'The request failed'); } finally { setAction(''); }
    };
    return { api, action, pending: !!action, send };
}

function Editor({ channel, onSaved }: { channel: ChannelContent; onSaved: (saved: ChannelContent) => void }) {
    const [name, setName] = useState(channel.name);
    const [content, setContent] = useState(channel.content);
    const { api, action, pending, send } = useSend();
    const body = { channelId: channel.channelId, name, content };
    const save = () => send('save', async () => onSaved(await api.request<ChannelContent>('PUT', `${path}/${channel.id}`, body)), 'Channel content saved');
    const publish = () => send('publish', async () => { onSaved(await api.request<ChannelContent>('PUT', `${path}/${channel.id}`, body)); onSaved(await api.request<ChannelContent>('POST', `${path}/${channel.id}/publish`, {})); }, 'Published to Discord');
    return <div className="pn cp">
        <div className="cph"><b>{channel.name}</b><span className="f" />{channel.publishedAt ? <span className="pill pub"><i className="mi">check</i>{`Published ${longDate(channel.publishedAt)}`}</span> : <span className="pill not"><i className="mi">schedule</i>Not published</span>}</div>
        <div className="kv2"><span>Channel</span><span className="mono">{channel.channelId}</span><span>Messages</span><span>{channel.messageIds.length}</span></div>
        <Input label="Name" value={name} onChange={setName} />
        <div className="pv"><div className="csec"><span className="pvh">Content</span><textarea className="ta" style={{ minHeight: 304 }} aria-label="Content" value={content} onChange={event => setContent(event.target.value)} /></div><Preview content={content} /></div>
        {hint}
        <div className="btns"><BusyButton busy={pending} spin={action === 'save'} type="button" className="gb" disabled={!name} onClick={() => void save()}>Save</BusyButton><BusyButton busy={pending} spin={action === 'publish'} type="button" className="gd" disabled={!name} onClick={() => void publish()}>Save and publish</BusyButton><span className="f" /></div>
    </div>;
}

function AddChannel({ onAdded, onCancel }: { onAdded: (added: ChannelContent) => void; onCancel: () => void }) {
    const [form, setForm] = useState<ChannelRequest>({ channelId: '', name: '', content: '' });
    const { api, pending, send } = useSend();
    const ready = !!form.channelId && !!form.name && !!form.content && !pending;
    const add = () => send('add', async () => onAdded(await api.request<ChannelContent>('POST', path, form)));
    return <div className="pn cp"><div className="csec"><h4>Add channel</h4><div className="crow"><Input label="Channel ID" value={form.channelId} onChange={channelId => setForm({ ...form, channelId })} /><Input label="Name" value={form.name} onChange={name => setForm({ ...form, name })} /></div><textarea className={form.content ? 'ta' : 'ta ph3'} placeholder="Content" aria-label="Content" value={form.content} onChange={event => setForm({ ...form, content: event.target.value })} /><div className="btns"><BusyButton busy={pending} type="button" className="gd" disabled={!ready} onClick={() => void add()}>Add</BusyButton><button type="button" onClick={onCancel}>Cancel</button></div></div>{hint}</div>;
}

const status = (channel: ChannelContent) => channel.publishedAt ? `Published ${longDate(channel.publishedAt)}` : 'Not published';

function Channels({ channels }: { channels: ChannelContent[] }) {
    const layout = useLayout();
    const setData = useSetApiData();
    const [selected, setSelected] = useState<string>(channels[0]?.id ?? '');
    const [adding, setAdding] = useState(false);
    const current = channels.find(channel => channel.id === selected);
    const view = adding || !current ? 'add' : current.id;
    const saved = (item: ChannelContent) => setData<ChannelContent[]>(path, list => (list ?? []).map(channel => channel.id === item.id ? item : channel));
    const added = (item: ChannelContent) => { setData<ChannelContent[]>(path, list => [...(list ?? []), item]); setAdding(false); setSelected(item.id); };
    const pick = (id: string) => { setAdding(false); setSelected(id); };
    const options = channels.map(channel => ({ value: channel.id, label: channel.name }));
    const list = layout === 'desk'
        ? <div className="pn lt list-rows"><div className="add10"><button type="button" onClick={() => setAdding(true)}><i className="mi">add</i>Add channel</button></div>{channels.map(channel => <button type="button" className={channel.id === view ? 'lrow s56 stack cla on' : 'lrow s56 stack cla'} aria-pressed={channel.id === view} key={channel.id} onClick={() => pick(channel.id)}><b>{channel.name}</b><small><span className={channel.publishedAt ? 'dot' : 'dot n'} />{status(channel)}</small></button>)}{view === 'add' ? <button type="button" className="cadd on" aria-pressed="true"><i className="mi">add</i>Add channel</button> : null}</div>
        : <div className="pk8">{current ? <Select className="sel" value={adding ? '' : current.id} options={options} onChange={pick} label="Channel"><span className="lb">Channel</span><b>{adding ? 'Choose a channel' : current.name}</b><span className="f" /><small>{adding ? '' : status(current)}</small><i className="mi">expand_more</i></Select> : null}<button type="button" className="add" onClick={() => setAdding(true)}><i className="mi">add</i>Add channel</button></div>;
    return <div className="cl">{list}{adding || !current ? <AddChannel onAdded={added} onCancel={() => setAdding(false)} /> : <Editor channel={current} onSaved={saved} key={current.id} />}</div>;
}

const sampleChannels: ChannelContent[] = rows(5, index => ({ id: String(index), channelId: words(18), name: words(10, index), content: words(60), messageIds: [], publishedAt: null }));

export function ChannelsPage() {
    const query = useApiQuery<ChannelContent[]>(path);
    return <AdminPage tab="Channels" body="ch"><QueryView query={query} failed="The channels did not load" sample={sampleChannels}>{channels => <Channels channels={channels} />}</QueryView></AdminPage>;
}
