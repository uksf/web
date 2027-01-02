import { RetryButton } from '../../../ui/retry-button';
import { BusyButton } from '../../../ui/busy-button';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useAuthState } from '../../../core/auth-context';
import { useCore } from '../../core-context';
import { useHub } from '../../hubs';
import { apiKey, useApiMutation, useSetApiData } from '../../query';
import type { ApiError } from '../../../core/api';
import { usePhone } from '../../shell/use-phone';
import { PageFailed, PageLoading, PageNotFound } from '../../states';
import { BoardDialog } from './board-dialog';
import { moveCard, type CardDrop } from './board-model';
import { CardDialog } from './card-dialog';
import { boardPath, useRefetch, type Board, type BoardCard, type BoardColumn } from './info-api';
import { Columns, PhoneColumns } from './kanban';
import { useDoneCards } from './use-done-cards';
import './section.css';

function NewCard({ boardId }: { boardId: string }) {
    const { messages } = useCore();
    const [title, setTitle] = useState('');
    const create = useApiMutation<{ title: string }, BoardCard>('POST', `/boards/${boardId}/cards`);
    const ready = !!title.trim() && !create.isPending;
    const add = () => {
        if (!ready) return;
        create.mutate({ title: title.trim() }, { onSuccess: () => setTitle(''), onError: error => messages.failed(error.error) });
    };
    return <>
        <input size={1} className="inp2 nc" placeholder="New card title" aria-label="New card title" value={title} onChange={event => setTitle(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') add(); }} />
        <BusyButton busy={create.isPending} type="button" className={`gd${ready ? '' : ' off2'}`} disabled={!ready} onClick={add}>Add</BusyButton>
    </>;
}

export function BoardPage() {
    const { boardId = '' } = useParams();
    const [params, setParams] = useSearchParams();
    const { permissions } = useAuthState();
    const admin = permissions.includes('ADMIN');
    const phone = usePhone();
    const path = boardPath(boardId);
    const { api, messages } = useCore();
    const query = useQuery<Board, ApiError>({ queryKey: apiKey(path), queryFn: () => api.request('GET', path, undefined, { handleForbidden: false }), staleTime: 0, meta: { ownRefreshError: true } });
    const setData = useSetApiData();
    const refetch = useRefetch();
    const [settings, setSettings] = useState(false);
    const cardId = params.get('card');
    const [held, setHeld] = useState<{ boardId: string; card: BoardCard; column: BoardColumn } | null>(null);
    const holding = !!held && held.boardId === boardId && held.card.id === cardId;
    const doneCards = useDoneCards(query.data, boardId, holding ? null : cardId, query.dataUpdatedAt);
    const found = doneCards.opened;
    useEffect(() => {
        if (!holding) setHeld(found ? { boardId, ...found } : null);
    }, [holding, found, boardId]);
    const reload = () => void refetch(path);
    useHub(`board?boardId=${boardId}`, {
        ReceiveCardMoved: reload,
        ReceiveCardCreated: reload,
        ReceiveCardUpdated: reload,
        ReceiveCardDeleted: reload,
        ReceiveBoardUpdated: reload
    }, reload);
    const drop = (target: CardDrop) => {
        const board = query.data;
        if (!board) return;
        const source = board.columns.find(column => column.key === target.from);
        const currentIndex = source?.cards.findIndex(card => card.id === target.cardId) ?? -1;
        if (target.from === target.to && currentIndex === target.index) return;
        setData<Board>(path, current => current ? moveCard(current, target) : board);
        void api.request('PUT', `/boards/${boardId}/cards/${target.cardId}/move`, { targetColumn: target.to, targetIndex: target.index }).catch((error: { error?: string }) => {
            messages.failed(error.error || 'The card was not moved');
            reload();
        });
    };
    const openCard = (card: BoardCard) => setParams(previous => { const next = new URLSearchParams(previous); next.set('card', card.id); return next; });
    const closeCard = () => {
        setHeld(null);
        setParams(previous => { const next = new URLSearchParams(previous); next.delete('card'); return next; });
    };

    if (query.isPending) return <div className="info info-board"><PageLoading shape="board" label="Loading board" /></div>;
    const status = query.error?.statusCode;
    if (!query.data || (status && status < 500)) {
        if (status === 403) return <div className="info info-board"><section className="emp board-denied" role="alert"><i className="mi">lock</i><b>You don't have access to this board</b>
            <Link className="gb" to="/information/boards"><i className="mi">arrow_back</i>Back to Boards</Link></section></div>;
        return <div className="info info-board">{status === 404 ? <PageNotFound title="Board not found" detail="This board does not exist or was deleted" back={{ label: 'Back to Boards',
            to: '/information/boards' }} /> : <PageFailed title="Board did not load" onRetry={() => refetch(path)} />}</div>;
    }
    const board = doneCards.shown ?? query.data;
    const opened = holding ? held : found;
    const cardProps = { onOpen: openCard, onDrop: drop, onMore: doneCards.requestMore, more: doneCards.more };
    return <div className="info info-board" data-testid="board">
        <div className="ph kbh"><Link to="/information/boards" className="ib icb lg" aria-label="Back to boards"><i className="mi">arrow_back</i></Link>{phone ? <h1>{board.name}</h1> : <div><h1>{board.name}</h1></div>}<span className="f" />
            {query.isError ? <RetryButton className="gb" onRetry={() => refetch(path)}>Board refresh failed. Retry</RetryButton> : null}
            {phone ? null : <NewCard boardId={boardId} />}
            {admin ? <button type="button" className="ib icb lg" aria-label="Board settings" title="Board settings" onClick={() => setSettings(true)}><i className="mi">settings</i></button> : null}
        </div>
        {phone ? <div className="row2 pnc"><NewCard boardId={boardId} /></div> : null}
        {phone ? <PhoneColumns board={board} {...cardProps} /> : <Columns board={board} {...cardProps} />}
        {opened ? <CardDialog key={opened.card.id} board={board} card={opened.card} column={opened.column} phone={phone} onClose={closeCard} onChanged={() => { closeCard(); reload(); }} /> : null}
        {settings ? <BoardDialog boardId={boardId} onClose={() => setSettings(false)} onSaved={() => setSettings(false)} /> : null}
    </div>;
}
