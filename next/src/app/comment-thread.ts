import { useRunning } from '../ui/use-running';
import { useCore } from './core-context';
import { useHub } from './hubs';
import { useApiQuery, useSetApiData } from './query';

export type ThreadComment = { id: string; author: string; content: string; displayName: string; timestamp: string };
export type CommentThreadData = { comments: ThreadComment[] };

export const botCommentId = '000000000000000000000000';
export const commentThreadPath = (id: string) => `/commentthread/${id}`;
export const commentAuthorName = (name: string) => name === botCommentId ? 'Totally Not A Bot' : name;

function isComment(value: unknown): value is ThreadComment {
    return typeof value === 'object' && value !== null && 'id' in value && typeof value.id === 'string' && 'content' in value;
}

export function useCommentThread(threadId: string | null, options: { canPost?: boolean; staleTime?: number } = {}) {
    const { api } = useCore();
    const setData = useSetApiData();
    const { track, running } = useRunning();
    const path = threadId ? commentThreadPath(threadId) : null;
    const canPostEnabled = options.canPost !== false;
    const queryOptions = options.staleTime === undefined ? undefined : { staleTime: options.staleTime };
    const thread = useApiQuery<CommentThreadData>(path, queryOptions);
    const canPost = useApiQuery<boolean>(threadId && canPostEnabled ? `/commentthread/canpost/${threadId}` : null, queryOptions);
    useHub(threadId ? `commentThread?threadId=${threadId}` : null, {
        ReceiveComment: comment => {
            if (path && isComment(comment)) {
                setData<CommentThreadData>(path, current => ({ comments: [comment, ...(current?.comments ?? []).filter(item => item.id !== comment.id)] }));
            }
        },
        DeleteComment: id => {
            if (path) setData<CommentThreadData>(path, current => ({ comments: (current?.comments ?? []).filter(item => item.id !== id) }));
        }
    }, () => {
        void thread.refetch();
        if (canPostEnabled) void canPost.refetch();
    });
    const remove = (commentId: string) => track(commentId, api.request('POST', `${path}/${commentId}`, {})).then(() => {
        if (path) setData<CommentThreadData>(path, current => ({ comments: (current?.comments ?? []).filter(item => item.id !== commentId) }));
    });
    return { path, thread, canPost, remove, removing: running };
}
