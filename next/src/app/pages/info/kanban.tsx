import { useState, type CSSProperties, type PointerEvent } from 'react';
import { columnColours, doneColumn, initials, labelColour, type Board, type BoardCard, type BoardColumn } from './info-api';
import type { CardDrop } from './board-model';
import type { MoreState } from './use-done-cards';
import { useCardDrag, type Dragging } from './use-card-drag';

type CardProps = { onOpen: (card: BoardCard) => void; onDrop: (drop: CardDrop) => void; onMore: () => void; more: MoreState };
type StartDrag = (card: BoardCard, from: number) => (event: PointerEvent<HTMLElement>) => void;

const colour = (key: number) => ({ '--sc': columnColours[key] ?? columnColours[0] }) as CSSProperties;

function CardTile({ card, column, phone, dragging, start, open }: { card: BoardCard; column: number; phone: boolean; dragging: boolean; start: StartDrag; open: () => void }) {
    return <button type="button" className={`lrow s74 col kc${dragging ? ' drag' : ''}`} data-card={card.id} onPointerDown={start(card, column)} onClick={open}>
        <b>{card.title}</b>
        {card.labels.length || card.assigneeName ? <div className="km">
            {card.labels.map(label => <span className="lb tint" key={label} style={{ '--lc': labelColour(label) } as CSSProperties}>{label}</span>)}
            <span className="f" />
            {card.assigneeName ? phone ? <span className="avs" title={card.assigneeName}>{initials(card.assigneeName)}</span> : <span className="asn">{card.assigneeName}</span> : null}
        </div> : null}
    </button>;
}

function Ghost({ dragging }: { dragging: Dragging | null }) {
    if (!dragging) return null;
    return <div className="kc ghost" aria-hidden="true" style={{ left: dragging.x - 24, top: dragging.y - 16, width: dragging.width }}><b>{dragging.card.title}</b></div>;
}

function MoreDone({ column, more, onMore }: { column: BoardColumn; more: MoreState; onMore: () => void }) {
    if (column.key !== doneColumn || (column.cards.length >= column.totalCards && more !== 'error')) return null;
    const label = more === 'error' ? 'Done cards did not load. Retry' : 'Load more';
    return <button type="button" className="kmore" aria-busy={more === 'loading'} onClick={onMore}><i className="mi">expand_more</i>{label}</button>;
}

function useCards({ onOpen, onDrop }: CardProps) {
    const drag = useCardDrag(onDrop);
    const open = (card: BoardCard) => () => { if (drag.clickAllowed()) onOpen(card); };
    return { ...drag, open };
}

export function Columns({ board, ...props }: CardProps & { board: Board }) {
    const { dragging, start, open } = useCards(props);
    return <div className="kcs" data-testid="columns">
                {board.columns.map(column => <section className={`kcol dots${dragging?.over === column.key && dragging.from !== column.key ? ' over' : ''}`}
                    style={colour(column.key)} key={column.key} aria-label={column.name} data-column={column.key}>
            <div className="kh"><i className="sd" /><span>{column.name}</span><em>{column.totalCards}</em></div>
            <div className="kb">{column.cards.map(card => <CardTile key={card.id} card={card} column={column.key} phone={false} dragging={dragging?.card.id === card.id} start={start} open={open(card)} />)}</div>
            <MoreDone column={column} more={props.more} onMore={props.onMore} />
        </section>)}
        <Ghost dragging={dragging} />
    </div>;
}

export function PhoneColumns({ board, ...props }: CardProps & { board: Board }) {
    const { dragging, start, open } = useCards(props);
    const [selected, setSelected] = useState(board.columns[0]?.key ?? 0);
    const column = board.columns.find(item => item.key === selected) ?? board.columns[0];
    return <>
        <div className="stb" role="tablist" aria-label="Columns">{board.columns.map(item => {
            const count = item.totalCards - (dragging?.from === item.key ? 1 : 0);
            const over = dragging?.over === item.key ? ' over' : '';
                        return <button type="button" role="tab" aria-selected={item.key === selected} key={item.key} className={`${item.key === selected ? 'on' : ''}${over}`}
                            style={colour(item.key)} data-column={item.key} data-drop="end" data-count={count} onClick={() => setSelected(item.key)}>
                <i className="sd" />{`${item.name} ${item.totalCards}`}</button>;
        })}</div>
                {column ? <div className="kb one" role="tabpanel" aria-label={column.name} data-column={column.key}>{column.cards.map(card => <CardTile key={card.id}
                    card={card} column={column.key} phone dragging={dragging?.card.id === card.id} start={start} open={open(card)} />)}<MoreDone column={column}
                    more={props.more} onMore={props.onMore} />
            </div> : null}
        <div className="hint2">Hold a card to move it to another column</div>
        <Ghost dragging={dragging} />
    </>;
}
