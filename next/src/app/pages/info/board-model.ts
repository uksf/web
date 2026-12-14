import type { Board, BoardCard } from './info-api';

export type CardDrop = { cardId: string; from: number; to: number; index: number };

export function moveCard(board: Board, drop: CardDrop): Board {
    const card = board.columns.find(column => column.key === drop.from)?.cards.find(item => item.id === drop.cardId);
    if (!card) return board;
    return {
        ...board,
        columns: board.columns.map(column => {
            let cards = column.cards;
            let totalCards = column.totalCards;
            if (column.key === drop.from) {
                cards = cards.filter(item => item.id !== drop.cardId);
                if (drop.from !== drop.to) totalCards--;
            }
            if (column.key === drop.to) {
                cards = [...cards.slice(0, drop.index), card, ...cards.slice(drop.index)];
                if (drop.from !== drop.to) totalCards++;
            }
            return cards === column.cards ? column : { ...column, cards, totalCards };
        })
    };
}

export function appendDone(board: Board, key: number, more: BoardCard[]): Board {
    return { ...board, columns: board.columns.map(column => column.key === key ? { ...column, cards: [...column.cards, ...more.filter(card => !column.cards.some(existing => existing.id === card.id))] } : column) };
}

export function findCard(board: Board, cardId: string | null) {
    if (!cardId) return null;
    for (const column of board.columns) {
        const card = column.cards.find(item => item.id === cardId);
        if (card) return { card, column };
    }
    return null;
}

export function mergeBoardUpdate(board: Board, update: Partial<Board>): Board {
    return {
        ...board,
        ...(update.name ? { name: update.name } : {}),
        ...(update.labels ? { labels: update.labels } : {}),
        ...(update.members ? { members: update.members } : {}),
        ...(update.permissions ? { permissions: update.permissions } : {})
    };
}
