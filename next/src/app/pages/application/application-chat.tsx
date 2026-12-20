import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { useCore } from '../../core-context';
import { useHub } from '../../hubs';
import { useApiQuery, useSetApiData } from '../../query';
import { timeAgo } from '../../time';
import { failure } from './application-data';

export type Comment = { id: string; author: string; content: string; displayName: string; timestamp: string };
type Thread = { comments: Comment[] };

const emptyId = '000000000000000000000000';
const shownCount = 4;

function isComment(value: unknown): value is Comment {
    return typeof value === 'object' && value !== null && 'id' in value && 'content' in value;
}

export function ApplicationChat({ threadId, accountId, closed = false, placeholder = 'Write a message to your SR1' }: { threadId: string; accountId: string; closed?: boolean; placeholder?: string }) {
    const { api, messages } = useCore();
    const setData = useSetApiData();
    const path = `/commentthread/${threadId}`;
    const thread = useApiQuery<Thread>(path);
    const canPost = useApiQuery<boolean>(closed ? null : `/commentthread/canpost/${threadId}`);
    const [text, setText] = useState('');
    const [expanded, setExpanded] = useState(false);
    const [posting, setPosting] = useState(false);
    useHub(`commentThread?threadId=${threadId}`, {
        ReceiveComment: (comment: unknown) => { if (isComment(comment)) setData<Thread>(path, current => ({ comments: [comment, ...(current?.comments ?? []).filter(item => item.id !== comment.id)] })); },
        DeleteComment: (id: unknown) => setData<Thread>(path, current => ({ comments: (current?.comments ?? []).filter(item => item.id !== id) }))
    }, () => { void thread.refetch(); if (!closed) void canPost.refetch(); });

    const ordered = [...(thread.data?.comments ?? [])].reverse();
    const hidden = expanded ? 0 : Math.max(0, ordered.length - shownCount);
    const visible = ordered.slice(hidden);
    const post = (event?: FormEvent) => {
        event?.preventDefault();
        if (!text.trim() || posting) return;
        setPosting(true);
        api.request('PUT', path, { content: text }).then(() => { setText(''); setPosting(false); void thread.refetch(); }, error => {
            setPosting(false);
            messages.show(failure(error, 'Your message was not sent'));
        });
    };
    const keyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); post(); } };
    const remove = (comment: Comment) => api.request('POST', `${path}/${comment.id}`, {}).then(() => setData<Thread>(path, current => ({ comments: (current?.comments ?? []).filter(item => item.id !== comment.id) })), () => messages.show('Failed to delete comment'));

    return <>
        <div className="cmt" aria-live="polite">
            {thread.isPending ? <span className="muted">Loading messages</span> : thread.isError ? <span className="muted">Messages could not be loaded</span> : !ordered.length ? <span className="muted">No messages yet</span> : null}
            {hidden ? <button type="button" className="more" onClick={() => setExpanded(true)}>{`Show ${hidden} earlier message${hidden === 1 ? '' : 's'}`}</button> : null}
            {visible.map(comment => <div className={comment.author === accountId ? 'm me' : 'm'} key={comment.id}>
                <b>{comment.displayName === emptyId ? 'Totally Not A Bot' : comment.displayName}</b><em title={new Date(comment.timestamp).toLocaleString('en-GB')}>{timeAgo(comment.timestamp)}</em>
                {comment.author === accountId && !closed ? <button type="button" className="del" aria-label="Delete comment" onClick={() => void remove(comment)}><i className="mi">delete</i></button> : null}
                <p>{comment.content}</p>
            </div>)}
        </div>
        {closed ? <span className="rvn"><i className="mi">lock</i>This chat closed when you joined</span>
            : canPost.data ? <form className="stack chatf" onSubmit={post}>
                <div className="fld">
                    <div className={text ? 'inp ta' : 'inp ph ta'}>
                        <textarea className="f" placeholder={placeholder} aria-label="Message" maxLength={1000} disabled={posting}
                            value={text} onChange={event => setText(event.target.value)} onKeyDown={keyDown} />
                    </div>
                    {text.length > 900 ? <span className="hint">{`${text.length} / 1000`}</span> : null}
                </div>
                <div className="acts"><span className="sp" /><button type="submit" className={text.trim() && !posting ? 'btn q sm' : 'btn q sm off'} disabled={!text.trim() || posting}>Send</button></div>
            </form> : null}
    </>;
}
