import { SkeletonOf } from '../../skeleton';
import { BusyButton } from '../../../ui/busy-button';
import { type FormEvent, type KeyboardEvent, useState } from 'react';
import { useAuthState } from '../../../core/auth-context';
import { commentAuthorName, commentThreadPath, useCommentThread, type CommentThreadData, type ThreadComment } from '../../comment-thread';
import { useCore } from '../../core-context';
import { useApiMutation, useApiQuery } from '../../query';
import { timeAgo } from '../../time';

export type Comment = ThreadComment;

export type ChatTab = 'application' | 'recruiter';

export function ChatTabs({ tab, setTab, counts }: { tab: ChatTab; setTab: (tab: ChatTab) => void; counts: Record<ChatTab, number | undefined> }) {
    const item = (id: ChatTab, label: string) => <button type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : undefined} onClick={() => setTab(id)}>{label}{counts[id] === undefined ? null : <small>{counts[id]}</small>}</button>;
    return <nav className="rvx" role="tablist" aria-label="Chats">{item('application', 'Application chat')}{item('recruiter', 'Recruiter chat')}</nav>;
}

export function useThreadCount(id: string) {
    return useApiQuery<CommentThreadData>(commentThreadPath(id)).data?.comments.length;
}

export function CommentThread({ id, hint, placeholder }: { id: string; hint: string; placeholder: string }) {
    const { account } = useAuthState();
    const { messages } = useCore();
    const { thread, canPost, remove: removeComment, removing } = useCommentThread(id);
    const [text, setText] = useState('');
    const post = useApiMutation<{ content: string }>('PUT', commentThreadPath(id));
    const remove = (commentId: string) => removeComment(commentId).catch((error: { error?: string }) => messages.failed(error?.error || 'The message was not deleted'));
    const send = (event?: FormEvent) => {
        event?.preventDefault();
        if (!text.trim() || post.isPending) return;
        post.mutate({ content: text }, { onSuccess: () => setText(''), onError: error => messages.failed(error.error || 'Your message was not sent') });
    };
    const enter = (event: KeyboardEvent<HTMLTextAreaElement>) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send(); } };
    const comments = [...(thread.data?.comments ?? [])].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    return <>
        <span className="rvn"><i className="mi" aria-hidden="true">visibility</i>{hint}</span>
        <div className="rvm" data-testid="comments">
            {thread.isPending ? <SkeletonOf shape="lines" label="Loading messages" /> : thread.isError ? <span className="rvn">Messages failed to load</span> : !comments.length ? <span className="rvn">No messages yet</span> : null}
            {comments.map(comment => <div className="m" key={comment.id}>
                <b>{commentAuthorName(comment.displayName)}</b><em title={new Date(comment.timestamp).toLocaleString('en-GB')}>{timeAgo(comment.timestamp)}</em>
                {comment.author === account?.id ? <BusyButton busy={removing(comment.id)} type="button" className="rvdel mi icb" aria-label="Delete message" onClick={() => void remove(comment.id)} data-tip="Delete">delete</BusyButton> : null}
                <p>{comment.content}</p>
            </div>)}
        </div>
        {canPost.data ? <form className="rvi" onSubmit={send}>
            <textarea className="ta" aria-label="Message" placeholder={placeholder} maxLength={1000} disabled={post.isPending} value={text} onChange={event => setText(event.target.value)} onKeyDown={enter} />
            {text.length > 900 ? <small className="rvn">{`${text.length} / 1000`}</small> : null}
            <BusyButton busy={post.isPending} type="submit" className="gb" disabled={!text.trim()}>Send</BusyButton>
        </form> : null}
    </>;
}
