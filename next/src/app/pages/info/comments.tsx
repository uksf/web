import { useState } from 'react';
import { useAuthState } from '../../../core/auth-context';
import { useCore } from '../../core-context';
import { useHub } from '../../hubs';
import { useApiQuery, useSetApiData } from '../../query';
import { timeAgo } from '../../time';
import { initials, rootFolder, type Comment } from './info-api';

type Thread = { comments: Comment[] };

const isComment = (value: unknown): value is Comment => typeof value === 'object' && value !== null && 'id' in value && typeof value.id === 'string' && 'content' in value;

const author = (name: string) => name === rootFolder ? 'Totally Not A Bot' : name;

export function useComments(threadId: string | null) {
    const path = threadId ? `/commentthread/${threadId}` : null;
    const thread = useApiQuery<Thread>(path, { staleTime: 0 });
    const canPost = useApiQuery<boolean>(threadId ? `/commentthread/canpost/${threadId}` : null, { staleTime: 0 });
    const setData = useSetApiData();
    useHub(threadId ? `commentThread?threadId=${threadId}` : null, {
        ReceiveComment: comment => { if (path && isComment(comment)) setData<Thread>(path, current => ({ comments: [comment, ...(current?.comments ?? []).filter(item => item.id !== comment.id)] })); },
        DeleteComment: id => path && setData<Thread>(path, current => ({ comments: (current?.comments ?? []).filter(item => item.id !== id) }))
    }, () => { void thread.refetch(); void canPost.refetch(); });
    return { path, thread, canPost: canPost.data === true };
}

function CommentFailure({ onRetry }: { onRetry: () => void }) {
    return <div className="cms" role="alert"><span className="emp3">Comments did not load</span><button type="button" onClick={onRetry}>Retry</button></div>;
}

export function Comments({ threadId, comments, failed, onRetry }: { threadId: string | null; comments: ReturnType<typeof useComments>; failed?: boolean; onRetry?: () => void }) {
    const { api, messages } = useCore();
    const { account } = useAuthState();
    const setData = useSetApiData();
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    if (!threadId) {
        if (failed && onRetry) return <CommentFailure onRetry={onRetry} />;
        return <span className="emp3">Loading comments</span>;
    }
    if (comments.thread.isError && !comments.thread.isFetching) return <CommentFailure onRetry={() => void comments.thread.refetch()} />;
    const list = comments.thread.data?.comments;
    const post = () => {
        if (!text.trim() || busy) return;
        setBusy(true);
        api.request('PUT', `/commentthread/${threadId}`, { content: text })
            .then(() => { setText(''); void comments.thread.refetch(); })
            .catch((error: { error?: string }) => messages.show(error.error ?? 'Comment was not posted'))
            .finally(() => setBusy(false));
    };
    const remove = (comment: Comment) => {
        api.request('POST', `/commentthread/${threadId}/${comment.id}`, {})
            .then(() => { if (comments.path) setData<Thread>(comments.path, current => ({ comments: (current?.comments ?? []).filter(item => item.id !== comment.id) })); })
            .catch((error: { error?: string }) => messages.show(error.error ?? 'Comment was not deleted'));
    };
    return <>
                <div className="cms">{!list ? <span className="emp3">Loading comments</span> : list.length === 0 ? <span className="emp3">No comments yet</span> : list.map(comment => <div className="cm" key={comment.id}>
            <span className="avs">{initials(author(comment.displayName))}</span><div><div className="cmh"><b>{author(comment.displayName)}</b>
            <span title={new Date(comment.timestamp).toLocaleString()}>{timeAgo(comment.timestamp)}</span></div><p>{comment.content}</p>
            </div>{comment.author === account?.id ? <button type="button" className="ib sm" aria-label="Delete comment" title="Delete comment" onClick={() => remove(comment)}><i className="mi">delete</i>
            </button> : null}</div>)}</div>
                {comments.canPost ? <input className="inp2 cin" aria-label="Write a comment" placeholder="Write a comment" maxLength={1000} value={text}
                    disabled={busy} onChange={event => setText(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); post(); }
                    }} /> : null}
    </>;
}
