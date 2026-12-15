import { useState } from 'react';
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
import { appendDone, findCard, mergeBoardUpdate, moveCard, type CardDrop } from './board-model';
import { CardDialog } from './card-dialog';
import { boardPath, doneColumn, useRefetch, type Board, type BoardCard } from './info-api';
import { Columns, PhoneColumns } from './kanban';
import './section.css';

function NewCard({ boardId, onCreated }: { boardId: string; onCreated: () => void }) {
    const { messages } = useCore();
    const [title, setTitle] = useState('');
    const create = useApiMutation<{ title: string }, BoardCard>('POST', `/boards/${boardId}/cards`);
    const ready = !!title.trim() && !create.isPending;
    const add = () => {
        if (!ready) return;
        create.mutate({ title: title.trim() }, { onSuccess: () => { setTitle(''); onCreated(); }, onError: error => messages.show(error.error) });
    };
    return <>
        <input size={1} className="inp2 nc" placeholder="New card title" aria-label="New card title" value={title} onChange={event => setTitle(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') add(); }} />
        <button type="button" className={`gd${ready ? '' : ' off2'}`} disabled={!ready} onClick={add}>Add</button>
    </>;
}

export function BoardPage() {
    const { boardId = '' } = useParams();
    const [params, setParams] = useSearchParams();
    const { permissions } = useAuthState();
    const admin = permissions.includes('ADMIN');
    const phone = usePhone();
    const path = boardPath(boardId);
    const { api } = useCore();
    const query = useQuery<Board, ApiError>({ queryKey: apiKey(path), queryFn: () => api.request('GET', path, undefined, { handleForbidden: false }), staleTime: 0 });
    const setData = useSetApiData();
    const refetch = useRefetch();
    const [settings, setSettings] = useState(false);
    const reload = () => void refetch(path);
    useHub(`board?boardId=${boardId}`, {
        ReceiveCardMoved: reload,
        ReceiveCardCreated: reload,
        ReceiveCardUpdated: reload,
        ReceiveCardDeleted: reload,
        ReceiveBoardUpdated: update => {
            const board = query.data;
            if (board && typeof update === 'object' && update) setData<Board>(path, current => mergeBoardUpdate(current ?? board, update));
        }
    }, reload);
    const drop = (target: CardDrop) => {
        const board = query.data;
        if (!board) return;
        const source = board.columns.find(column => column.key === target.from);
        const currentIndex = source?.cards.findIndex(card => card.id === target.cardId) ?? -1;
        if (target.from === target.to && currentIndex === target.index) return;
        setData<Board>(path, current => current ? moveCard(current, target) : board);
        void api.request('PUT', `/boards/${boardId}/cards/${target.cardId}/move`, { targetColumn: target.to, targetIndex: target.index }).catch(reload);
    };
    const more = () => {
        const done = query.data?.columns.find(column => column.key === doneColumn);
        const board = query.data;
        if (!done || !board) return;
        void api.request<BoardCard[]>('GET', `/boards/${boardId}/done?skip=${done.cards.length}&take=20`).then(cards => setData<Board>(path, current => appendDone(current ?? board, doneColumn, cards)));
    };
    const openCard = (card: BoardCard) => setParams(previous => { const next = new URLSearchParams(previous); next.set('card', card.id); return next; });
    const closeCard = () => setParams(previous => { const next = new URLSearchParams(previous); next.delete('card'); return next; });

    if (query.isPending) return <div className="info info-board"><PageLoading label="Loading board" /></div>;
    if (query.isError) {
        const status = query.error?.statusCode;
        if (status === 403) return <div className="info info-board"><section className="app-state" role="alert"><i className="mi">lock</i><b>You don't have access to this board</b><div className="r"><Link className="app-bt b" to="/information/boards"><i className="mi">arrow_back</i>Back to Boards</Link></div></section></div>;
        return <div className="info info-board">{status === 404 ? <PageNotFound title="Board not found" detail="This board does not exist or was deleted" back={{ label: 'Back to Boards', to: '/information/boards' }} /> : <PageFailed title="Board did not load" onRetry={reload} />}</div>;
    }
    const board = query.data;
    const opened = findCard(board, params.get('card'));
    const cardProps = { onOpen: openCard, onDrop: drop, onMore: more };
    return <div className="info info-board" data-testid="board">
        <div className="ph kbh"><Link to="/information/boards" className="ib" aria-label="Back to boards"><i className="mi">arrow_back</i></Link>{phone ? <h1>{board.name}</h1> : <div><h1>{board.name}</h1></div>}<span className="f" />
            {phone ? null : <NewCard boardId={boardId} onCreated={reload} />}
            {admin ? <button type="button" className="ib" aria-label="Board settings" title="Board settings" onClick={() => setSettings(true)}><i className="mi">settings</i></button> : null}
        </div>
        {phone ? <div className="row2 pnc"><NewCard boardId={boardId} onCreated={reload} /></div> : null}
        {phone ? <PhoneColumns board={board} {...cardProps} /> : <Columns board={board} {...cardProps} />}
        {opened ? <CardDialog key={opened.card.id} board={board} card={opened.card} column={opened.column} phone={phone} onClose={closeCard} onChanged={() => { closeCard(); reload(); }} /> : null}
        {settings ? <BoardDialog boardId={boardId} onClose={() => setSettings(false)} onSaved={() => { setSettings(false); reload(); }} /> : null}
    </div>;
}
