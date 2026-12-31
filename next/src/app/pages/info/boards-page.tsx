import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useAuthState } from '../../../core/auth-context';
import type { ApiError } from '../../../core/api';
import { useRunning } from '../../../ui/use-running';
import { useCore } from '../../core-context';
import { useApiMutation } from '../../query';
import { rows, words } from '../../skeleton';
import { QueryView } from '../../states';
import { BoardDialog } from './board-dialog';
import { useBoards, type BoardListItem } from './info-api';
import { Confirm, MenuItems } from './overlay';
import './section.css';

function BoardTile({ board, admin, onSettings, onDelete }: { board: BoardListItem; admin: boolean; onSettings: () => void; onDelete: () => void }) {
    const [menu, setMenu] = useState(false);
    return <div className={`pn bb${menu ? ' mo' : ''}`} style={{ '--bc': board.color } as CSSProperties} data-testid="board-tile">
                <div className="bt2"><i className="mi">view_kanban</i>{admin ? <span className="mw">
            <button type="button" className="ib icb" aria-label={`Options for ${board.name}`} aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)} data-tip="Options"><i className="mi">more_vert</i>
            </button>{menu ? <MenuItems label={`Options for ${board.name}`} onClose={() => setMenu(false)} items={[{ icon: 'settings', label: 'Settings', onClick: onSettings }, { icon: 'delete', label: 'Delete',
            danger: true, onClick: onDelete }]} /> : null}</span> : null}</div>
        <Link to={`/information/boards/${board.id}`} className="bn"><b>{board.name}</b></Link>
        <span><i className="mi">group</i>{`${board.memberCount} members`}</span>
    </div>;
}

const sampleBoards: BoardListItem[] = rows(6, index => ({ id: String(index), name: words(12, index), color: '#2c2822', memberCount: 1 }));

export function BoardsPage() {
    const query = useBoards();
    const { permissions } = useAuthState();
    const { messages } = useCore();
    const admin = permissions.includes('ADMIN');
    const [dialog, setDialog] = useState<{ mode: 'create' } | { mode: 'edit'; id: string } | null>(null);
    const [deleting, setDeleting] = useState<BoardListItem | null>(null);
    const remove = useApiMutation<string>('DELETE', id => `/boards/${id}`);
    const { track, running } = useRunning();
    const confirmDelete = (board: BoardListItem) => {
        track(board.id, remove.mutateAsync(board.id))
            .catch((error: ApiError) => messages.failed(error.error))
            .finally(() => setDeleting(current => current?.id === board.id ? null : current));
    };
    return <div className="info info-boards" data-testid="boards">
                <div className="ph"><div><h1>Boards</h1><div className="sub">Task boards you can see. Open one to add or move cards</div></div>
            <span className="f" />{admin ? <button type="button" className="gd" onClick={() => setDialog({ mode: 'create' })}><i className="mi">add</i>Create board</button> : null}</div>
        <QueryView query={query} failed="Boards did not load" sample={sampleBoards}>{boards => boards.length === 0
            ? <div className="pn emp" data-state="empty"><i className="mi">view_kanban</i><b>No boards available</b></div>
            : <div className="bgr">{boards.map(board => <BoardTile key={board.id} board={board} admin={admin} onSettings={() => setDialog({ mode: 'edit', id: board.id })} onDelete={() => setDeleting(board)} />)}</div>}</QueryView>
        {dialog ? <BoardDialog boardId={dialog.mode === 'edit' ? dialog.id : null} onClose={() => setDialog(null)} onSaved={() => setDialog(null)} /> : null}
        {deleting ? <Confirm title={`Delete the board ${deleting.name}?`} body="The board and its cards are removed for everyone" confirm="Delete board" busy={running(deleting.id)} onCancel={() => setDeleting(null)} onConfirm={() => confirmDelete(deleting)} /> : null}
    </div>;
}
