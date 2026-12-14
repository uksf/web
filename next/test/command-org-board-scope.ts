import { sections } from './manifest';

const boardId = process.env.BOARD;
if (boardId && !sections.some(section => section.boards.some(board => board.id === boardId))) {
    throw new Error(`Unknown board: ${boardId}`);
}

export const scopedSections = boardId
    ? sections.map(section => ({ ...section, boards: section.boards.filter(board => board.id === boardId) })).filter(section => section.boards.length)
    : sections;
