import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useCore } from '../../core-context';
import { findCard, withExtraDone } from './board-model';
import { doneColumn, type Board, type BoardCard } from './info-api';

export type MoreState = 'idle' | 'loading' | 'error';

const pageSize = 20;

export function useDoneCards(board: Board | undefined, boardId: string, cardId: string | null, revision: number) {
    const { api } = useCore();
    const [pagination, setPagination] = useState({ boardId, take: 0 });
    const take = pagination.boardId === boardId ? pagination.take : 0;
    const done = board?.columns.find(column => column.key === doneColumn);
    const skip = done?.cards.length ?? 0;
    const needed = !!done && skip < done.totalCards;
    const pages = useQuery<BoardCard[]>({
        queryKey: ['done-cards', boardId, revision, skip, take],
        queryFn: () => api.request('GET', `/boards/${boardId}/done?skip=${skip}&take=${take}`),
        enabled: needed && take > 0,
        staleTime: Infinity,
        placeholderData: (previous, query) => query?.queryKey[1] === boardId ? previous : undefined
    });
    const shown = board ? withExtraDone(board, needed ? pages.data ?? [] : []) : undefined;
    const opened = shown && cardId ? findCard(shown, cardId) : null;
    const requestMore = () => {
        if (pages.isFetching) return;
        if (pages.isError) { void pages.refetch(); return; }
        if (needed && (!pages.data || pages.data.length >= take)) setPagination({ boardId, take: take + pageSize });
    };
    useEffect(() => {
        if (!cardId || opened || !needed || pages.isFetching || pages.isError) return;
        if (take === 0 || (pages.data && pages.data.length >= take)) setPagination({ boardId, take: take + pageSize });
    }, [boardId, cardId, opened, needed, pages.data, pages.isFetching, pages.isError, take]);
    const more: MoreState = pages.isFetching ? 'loading' : pages.isError ? 'error' : 'idle';
    return { shown, opened, more, requestMore };
}
