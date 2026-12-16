import { useEffect, useRef, useState } from 'react';
import { useCore } from '../../core-context';
import { findCard, withExtraDone } from './board-model';
import { doneColumn, type Board, type BoardCard } from './info-api';

export type MoreState = 'idle' | 'loading' | 'error';

const pageSize = 20;

export function useDoneCards(board: Board | undefined, boardId: string, cardId: string | null) {
    const { api } = useCore();
    const [extra, setExtra] = useState<BoardCard[]>([]);
    const [more, setMore] = useState<MoreState>('idle');
    const [held, setHeld] = useState<BoardCard | null>(null);
    const [stopped, setStopped] = useState(false);
    const busy = useRef(false);
    const requested = useRef(-1);
    const boardRef = useRef(board);
    boardRef.current = board;
    const shown = board ? withExtraDone(board, extra) : undefined;
    const located = shown && cardId ? findCard(shown, cardId) : null;
    const done = shown?.columns.find(column => column.key === doneColumn);
    const skip = done?.cards.length ?? 0;
    const hasMore = !!done && skip < done.totalCards;
    const foundId = located?.card.id ?? '';

    useEffect(() => {
        if (!located) return;
        setHeld(current => current?.id === located.card.id && current.title === located.card.title && current.detail === located.card.detail ? current : located.card);
    }, [foundId, located?.card.title, located?.card.detail]);

    useEffect(() => { setStopped(false); }, [cardId]);

    const load = (from: number) => {
        if (busy.current || requested.current === from) return;
        busy.current = true;
        requested.current = from;
        setMore('loading');
        api.request<BoardCard[]>('GET', `/boards/${boardId}/done?skip=${from}&take=${pageSize}`)
            .then(cards => {
                const present = new Set(boardRef.current?.columns.flatMap(column => column.cards.map(card => card.id)) ?? []);
                let addedCount = 0;
                setExtra(current => {
                    for (const card of current) present.add(card.id);
                    const added = cards.filter(card => !present.has(card.id));
                    addedCount = added.length;
                    return added.length ? [...current, ...added] : current;
                });
                if (cards.length < pageSize || addedCount === 0) setStopped(true);
                setMore('idle');
            })
            .catch(() => { setStopped(true); setMore('error'); })
            .finally(() => { busy.current = false; });
    };

    useEffect(() => {
        if (!cardId || foundId || !hasMore || more !== 'idle' || stopped) return;
        load(skip);
    }, [cardId, foundId, hasMore, more, stopped, skip, boardId]);

    const requestMore = () => {
        if (busy.current) return;
        if (!hasMore && more !== 'error') return;
        requested.current = -1;
        setStopped(false);
        load(skip);
    };

    const column = done ?? shown?.columns[0];
    const opened = located ?? (held && held.id === cardId && column ? { card: held, column } : null);
    return { shown, opened, more, requestMore };
}
