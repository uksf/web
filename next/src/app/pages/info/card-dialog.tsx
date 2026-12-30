import { BusyButton } from '../../../ui/busy-button';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Select } from '../../../ui/select';
import { useCore } from '../../core-context';
import { timeAgo } from '../../time';
import { CardMarkdown } from './card-markdown';
import { Comments, useComments } from './comments';
import { columnColours, initials, labelColour, type Board, type BoardCard, type BoardColumn, type CardRequest } from './info-api';
import { Confirm, Modal } from './overlay';

type Values = { title: string; detail: string; labels: string[]; assigneeId: string };

const valuesOf = (card: BoardCard): Values => ({ title: card.title, detail: card.detail ?? '', labels: card.labels, assigneeId: card.assigneeId ?? '' });

function changed(values: Values, card: BoardCard) {
    const initial = valuesOf(card);
    const labels = [...values.labels].sort().join('\n') !== [...initial.labels].sort().join('\n');
    return values.title !== initial.title || values.detail !== initial.detail || values.assigneeId !== initial.assigneeId || labels;
}

function Description({ value, onChange }: { value: string; onChange: (value: string) => void }) {
    const [editing, setEditing] = useState(false);
    return <div className="cf"><label htmlFor="card-description">Description</label>
        {editing
                        ? <textarea id="card-description" className="dsc" placeholder="Add a more detailed description... (markdown supported)" value={value}
                            autoFocus onChange={event => onChange(event.target.value)} onBlur={() => setEditing(false)} />
            : value
                                ? <div id="card-description" className="dsc" tabIndex={0}
                                    onClick={event => { if (!(event.target as HTMLElement).closest('a')) setEditing(true); }}
                                    onKeyDown={event => { if (!(event.target as HTMLElement).closest('a') && (event.key === 'Enter' || event.key === ' ')) {
                                        event.preventDefault(); setEditing(true);
                                    } }}>
                    <CardMarkdown text={value} /></div>
                : <button type="button" id="card-description" className="dsc" onClick={() => setEditing(true)}><span className="ph3">Add a more detailed description...</span></button>}
        <span className="hint">Markdown supported. Click to edit</span></div>;
}

function Labels({ labels, known, onChange }: { labels: string[]; known: string[]; onChange: (labels: string[]) => void }) {
    const [adding, setAdding] = useState(false);
    const [text, setText] = useState('');
    const add = () => {
        const label = text.trim();
        if (label && !labels.includes(label)) onChange([...labels, label]);
        setText('');
        setAdding(false);
    };
    return <div className="cf"><label>Labels</label><div className="lbs">
                {labels.map(label => <span className="lbe" key={label} style={{ '--lc': labelColour(label) } as CSSProperties}>{label}<button type="button"
                    aria-label={`Remove ${label} label`} onClick={() => onChange(labels.filter(item => item !== label))} data-tip="Remove">
            <i className="mi">close</i></button></span>)}
        {adding
                        ? <>
                <input className="lbi" aria-label="Add label" placeholder="Add label..." list="card-labels" autoFocus value={text} onChange={event => setText(event.target.value)}
                    onBlur={add} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); add(); } if (event.key === 'Escape') { event.stopPropagation(); setText(''); setAdding(false); }
                    }} />
                <datalist id="card-labels">{known.filter(label => !labels.includes(label)).map(label => <option value={label} key={label} />)}</datalist></>
            : <button type="button" className="lba" onClick={() => setAdding(true)}><i className="mi">add</i>Add label</button>}
    </div></div>;
}

export function CardDialog({ board, card, column, phone, onClose, onChanged }: { board: Board; card: BoardCard; column: BoardColumn; phone: boolean; onClose: () => void; onChanged: () => void }) {
    const { api, messages } = useCore();
    const [values, setValues] = useState(() => valuesOf(card));
    const [tab, setTab] = useState<'comments' | 'activity'>('comments');
    const [confirming, setConfirming] = useState(false);
    const [action, setAction] = useState<'save' | 'delete' | null>(null);
    const busy = !!action;
    const [threadId, setThreadId] = useState(card.commentThreadId);
    const [threadFailed, setThreadFailed] = useState(false);
    const creating = useRef(false);
    const comments = useComments(threadId);
    const ensure = () => {
        if (threadId || creating.current) return;
        creating.current = true;
        setThreadFailed(false);
        void api.request<string>('POST', `/boards/${board.id}/cards/${card.id}/commentthread`, {})
            .then(id => setThreadId(id))
            .catch(() => setThreadFailed(true))
            .finally(() => { creating.current = false; });
    };
    useEffect(() => { ensure(); }, [threadId, board.id, card.id]);
    const change = (next: Partial<Values>) => setValues({ ...values, ...next });
    const ready = !!values.title.trim() && changed(values, card) && !busy;
    const fail = (error: { error?: string; statusCode?: number }) => {
        setAction(null);
        if (error.statusCode === 404) { messages.failed('This card was deleted'); onChanged(); return; }
        messages.failed(error.error ?? 'The change was not saved');
    };
    const save = () => {
        if (!ready) return;
        setAction('save');
        const body: CardRequest = { title: values.title, detail: values.detail, labels: values.labels, assigneeId: values.assigneeId || null };
        api.request('PUT', `/boards/${board.id}/cards/${card.id}`, body).then(onChanged, fail);
    };
    const remove = () => {
        setConfirming(false);
        setAction('delete');
        api.request('DELETE', `/boards/${board.id}/cards/${card.id}`).then(onChanged, fail);
    };
    const members = [{ value: '', label: 'Unassigned' }, ...board.members.map(member => ({ value: member.id, label: member.displayName }))];
    const assignee = members.find(member => member.value === values.assigneeId) ?? members[0];
    const activity = [...card.activity].reverse();
    const commentCount = comments.thread.data?.comments.length;
    return <>
        <Modal label="Card details" className={phone ? 'fsh' : 'dlg2'} onClose={confirming ? () => undefined : onClose}>
                        <div className="dh"><span className="crumb2"><i className="sd" style={{ '--sc': columnColours[column.key] } as CSSProperties} />{`${board.name} / ${column.name}`}</span><span className="f" />
                <button type="button" className="ib icb lg" aria-label="Close card details" onClick={onClose} data-tip="Close"><i className="mi">close</i></button></div>
            <input className="ttl2" aria-label="Card title" placeholder="Card title" value={values.title} onChange={event => change({ title: event.target.value })} />
            <div className="dg2">
                <div className="dcol"><Description value={values.detail} onChange={detail => change({ detail })} /></div>
                <div className="dcol side">
                                        <div className="cf"><label>Assignee</label>
                        <Select label="Assignee" options={members} value={values.assigneeId} onChange={assigneeId => change({ assigneeId })} className="inp2 dd2">
                            {assignee.value ? <span className="avs">{initials(assignee.label)}</span> : null}{assignee.label}<span className="f"
                            />
                        <i className="mi">expand_more</i></Select></div>
                    <Labels labels={values.labels} known={board.labels} onChange={labels => change({ labels })} />
                                        <div className="cmeta"><span>Created by</span><b>{card.createdByName}</b><span>Created</span>
                        <b title={new Date(card.createdAt).toLocaleString()}>{timeAgo(card.createdAt)}</b>{card.closedAt ? <><span>Closed</span>
                        <b title={new Date(card.closedAt).toLocaleString()}>{timeAgo(card.closedAt)}</b></> : null}</div>
                </div>
            </div>
                        <div className="ctabs" role="tablist"><button type="button" role="tab" aria-selected={tab === 'comments'} className={tab === 'comments' ? 'on' : ''} onClick={() => setTab('comments')}>
                <i className="mi">comment</i>{commentCount == null ? 'Comments' : `Comments ${commentCount}`}</button>
                <button type="button" role="tab" aria-selected={tab === 'activity'} className={tab === 'activity' ? 'on' : ''} onClick={() => setTab('activity')}>
                <i className="mi">history</i>{`Activity ${card.activity.length}`}</button></div>
                        {tab === 'comments' ? <Comments threadId={threadId} comments={comments} failed={threadFailed} onRetry={ensure} /> : <div className="cms">{activity.length ? activity.map(entry => <div className="act"
                            key={`${entry.timestamp}${entry.description}`}>
                <b>{entry.userName}</b><span>{entry.description}</span><em title={new Date(entry.timestamp).toLocaleString()}>{timeAgo(entry.timestamp)}</em></div>) : <span className="emp3">No activity</span>}</div>}
                        <div className="dft"><BusyButton busy={busy} spin={action === 'delete'} className="dl" type="button" onClick={() => setConfirming(true)}><i className="mi" aria-hidden="true">delete</i>Delete</BusyButton><span className="f" />
                <BusyButton busy={busy} spin={action === 'save'} className={`gd${ready ? '' : ' off2'}`} type="button" disabled={!ready} onClick={save}>Save</BusyButton></div>
        </Modal>
        {confirming ? <Confirm title={`Delete the card ${card.title}?`} body="This cannot be undone" confirm="Delete card" onCancel={() => setConfirming(false)} onConfirm={remove} /> : null}
    </>;
}
