import { BusyButton } from '../../../ui/busy-button';
import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { commentAuthorName, commentThreadPath, useCommentThread, type ThreadComment } from '../../comment-thread';
import { useCore } from '../../core-context';
import { timeAgo } from '../../time';
import { failure } from './application-data';

export type Comment = ThreadComment;

const shownCount = 4;

export function ApplicationChat({ threadId, accountId, closed = false, placeholder = 'Write a message to your SR1' }: { threadId: string; accountId: string; closed?: boolean; placeholder?: string }) {
    const { api, messages } = useCore();
    const { thread, canPost, remove: removeComment, removing } = useCommentThread(threadId, { canPost: !closed });
    const [text, setText] = useState('');
    const [expanded, setExpanded] = useState(false);
    const [posting, setPosting] = useState(false);

    const ordered = [...(thread.data?.comments ?? [])].reverse();
    const hidden = expanded ? 0 : Math.max(0, ordered.length - shownCount);
    const visible = ordered.slice(hidden);
    const post = (event?: FormEvent) => {
        event?.preventDefault();
        if (!text.trim() || posting) return;
        setPosting(true);
        api.request('PUT', commentThreadPath(threadId), { content: text }).then(() => { setText(''); setPosting(false); void thread.refetch(); }, error => {
            setPosting(false);
            messages.failed(failure(error, 'Your message was not sent'));
        });
    };
    const keyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); post(); } };
    const remove = (comment: Comment) => removeComment(comment.id).catch(() => messages.failed('Failed to delete comment'));

    return <>
        <div className="cmt" aria-live="polite">
            {thread.isPending ? <span className="muted">Loading messages</span> : thread.isError ? <span className="muted">Messages could not be loaded</span> : !ordered.length ? <span className="muted">No messages yet</span> : null}
            {hidden ? <button type="button" className="more" onClick={() => setExpanded(true)}>{`Show ${hidden} earlier message${hidden === 1 ? '' : 's'}`}</button> : null}
            {visible.map(comment => <div className={comment.author === accountId ? 'm me' : 'm'} key={comment.id}>
                <b>{commentAuthorName(comment.displayName)}</b><em title={new Date(comment.timestamp).toLocaleString('en-GB')}>{timeAgo(comment.timestamp)}</em>
                {comment.author === accountId && !closed ? <BusyButton busy={removing(comment.id)} type="button" className="del icb" aria-label="Delete comment" onClick={() => void remove(comment)} data-tip="Delete"><i className="mi">delete</i></BusyButton> : null}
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
                <div className="acts"><span className="sp" /><BusyButton busy={posting} type="submit" className={text.trim() ? 'btn q sm' : 'btn q sm off'} disabled={!text.trim()}>Send</BusyButton></div>
            </form> : null}
    </>;
}
