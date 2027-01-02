import { SkeletonOf } from '../../skeleton';
import { RetryButton } from '../../../ui/retry-button';
import { BusyButton } from '../../../ui/busy-button';
import { useState } from 'react';
import { useAuthState } from '../../../core/auth-context';
import { commentAuthorName, commentThreadPath, useCommentThread } from '../../comment-thread';
import { useCore } from '../../core-context';
import { loadFailed } from '../../query';
import { timeAgo } from '../../time';
import { initials, type Comment } from './info-api';

export function useComments(threadId: string | null) {
    const state = useCommentThread(threadId, { staleTime: 0 });
    return { ...state, canPost: state.canPost.data === true };
}

function CommentFailure({ onRetry }: { onRetry: () => unknown }) {
    return <div className="cms" role="alert"><span className="emp3">Comments did not load</span><RetryButton onRetry={onRetry}>Retry</RetryButton></div>;
}

export function Comments({ threadId, comments, failed, onRetry }: { threadId: string | null; comments: ReturnType<typeof useComments>; failed?: boolean; onRetry?: () => void }) {
    const { api, messages } = useCore();
    const { account } = useAuthState();
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    if (!threadId) {
        if (failed && onRetry) return <CommentFailure onRetry={onRetry} />;
        return <SkeletonOf shape="lines" label="Loading comments" />;
    }
    if (loadFailed(comments.thread) && !comments.thread.isFetching) return <CommentFailure onRetry={() => comments.thread.refetch()} />;
    const list = comments.thread.data?.comments;
    const post = () => {
        if (!text.trim() || busy) return;
        setBusy(true);
        api.request('PUT', commentThreadPath(threadId), { content: text })
            .then(() => { setText(''); void comments.thread.refetch(); })
            .catch((error: { error?: string }) => messages.failed(error.error ?? 'Comment was not posted'))
            .finally(() => setBusy(false));
    };
    const remove = (comment: Comment) => {
        comments.remove(comment.id)
            .catch((error: { error?: string }) => messages.failed(error.error ?? 'Comment was not deleted'));
    };
    return <>
                <div className="cms">{!list ? <SkeletonOf shape="lines" label="Loading comments" /> : list.length === 0 ? <span className="emp3">No comments yet</span> : list.map(comment => <div className="cm" key={comment.id}>
            <span className="avs">{initials(commentAuthorName(comment.displayName))}</span><div><div className="cmh"><b>{commentAuthorName(comment.displayName)}</b>
            <span title={new Date(comment.timestamp).toLocaleString()}>{timeAgo(comment.timestamp)}</span></div><p>{comment.content}</p>
            </div>{comment.author === account?.id ? <BusyButton busy={comments.removing(comment.id)} type="button" className="ib sm icb" aria-label="Delete comment" title="Delete" onClick={() => remove(comment)}><i className="mi">delete</i>
            </BusyButton> : null}</div>)}</div>
                {comments.canPost ? <input className="inp2 cin" aria-label="Write a comment" placeholder="Write a comment" maxLength={1000} value={text}
                    disabled={busy} onChange={event => setText(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); post(); }
                    }} /> : null}
    </>;
}
