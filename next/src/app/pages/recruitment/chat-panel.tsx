import { type FormEvent, type KeyboardEvent, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthState } from '../../../core/auth-context';
import { useCore } from '../../core-context';
import { useHub } from '../../hubs';
import { apiKey, useApiMutation, useApiQuery, useSetApiData } from '../../query';
import { timeAgo } from '../../time';

export type Comment = { id: string; author: string; content: string; displayName: string; timestamp: string };
type Thread = { comments: Comment[] };

const emptyId = '000000000000000000000000';
const threadPath = (id: string) => `/commentthread/${id}`;
const authorName = (name: string) => name === emptyId ? 'Totally Not A Bot' : name;

function useThread(id: string) {
    const setData = useSetApiData();
    const client = useQueryClient();
    const path = threadPath(id);
    const thread = useApiQuery<Thread>(path);
    const canPost = useApiQuery<boolean>(`/commentthread/canpost/${id}`);
    useHub(`commentThread?threadId=${id}`, {
        ReceiveComment: (comment: unknown) => setData<Thread>(path, current => {
            const incoming = comment as Comment;
            const comments = current?.comments ?? [];
            return { comments: comments.some(item => item.id === incoming.id) ? comments : [incoming, ...comments] };
        }),
        DeleteComment: (commentId: unknown) => setData<Thread>(path, current => ({ comments: (current?.comments ?? []).filter(item => item.id !== commentId) }))
    }, () => { void thread.refetch(); void canPost.refetch(); });
    const refresh = () => client.invalidateQueries({ queryKey: apiKey(path) });
    return { thread, canPost, refresh };
}

export type ChatTab = 'application' | 'recruiter';

export function ChatTabs({ tab, setTab, counts }: { tab: ChatTab; setTab: (tab: ChatTab) => void; counts: Record<ChatTab, number | undefined> }) {
    const item = (id: ChatTab, label: string) => <button type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : undefined} onClick={() => setTab(id)}>{label}{counts[id] === undefined ? null : <small>{counts[id]}</small>}</button>;
    return <nav className="rvx" role="tablist" aria-label="Chats">{item('application', 'Application chat')}{item('recruiter', 'Recruiter chat')}</nav>;
}

export function useThreadCount(id: string) {
    return useApiQuery<Thread>(threadPath(id)).data?.comments.length;
}

export function CommentThread({ id, hint, placeholder }: { id: string; hint: string; placeholder: string }) {
    const { account } = useAuthState();
    const { api, messages } = useCore();
    const { thread, canPost, refresh } = useThread(id);
    const [text, setText] = useState('');
    const post = useApiMutation<{ content: string }>('PUT', threadPath(id));
    const remove = (commentId: string) => api.request('POST', `${threadPath(id)}/${commentId}`, {}).then(() => refresh(), (error: { error?: string }) => messages.show(error?.error || 'The message was not deleted'));
    const send = (event?: FormEvent) => {
        event?.preventDefault();
        if (!text.trim() || post.isPending) return;
        post.mutate({ content: text }, { onSuccess: () => { setText(''); void refresh(); }, onError: error => messages.show(error.error || 'Your message was not sent') });
    };
    const enter = (event: KeyboardEvent<HTMLTextAreaElement>) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send(); } };
    const comments = [...(thread.data?.comments ?? [])].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    return <>
        <span className="rvn"><i className="mi" aria-hidden="true">visibility</i>{hint}</span>
        <div className="rvm" data-testid="comments">
            {thread.isPending ? <span className="rvn">Loading messages</span> : thread.isError ? <span className="rvn">Messages failed to load</span> : !comments.length ? <span className="rvn">No messages yet</span> : null}
            {comments.map(comment => <div className="m" key={comment.id}>
                <b>{authorName(comment.displayName)}</b><em title={new Date(comment.timestamp).toLocaleString('en-GB')}>{timeAgo(comment.timestamp)}</em>
                {comment.author === account?.id ? <button type="button" className="rvdel mi" aria-label="Delete message" onClick={() => void remove(comment.id)}>delete</button> : null}
                <p>{comment.content}</p>
            </div>)}
        </div>
        {canPost.data ? <form className="rvi" onSubmit={send}>
            <textarea className="ta" aria-label="Message" placeholder={placeholder} maxLength={1000} disabled={post.isPending} value={text} onChange={event => setText(event.target.value)} onKeyDown={enter} />
            {text.length > 900 ? <small className="rvn">{`${text.length} / 1000`}</small> : null}
            <button type="submit" className="gb" disabled={!text.trim() || post.isPending}>Send</button>
        </form> : null}
    </>;
}
