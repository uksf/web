import { allHomeBoards } from '../src/home-boards';
import type { Correspondence } from './gate-utils';
import type { PickId } from './picks';

export type Board = {
    id: string;
    original: string | null;
    file: string;
    route: string;
    width: number;
    height: number;
    role: string;
    fixture: string;
    correspondences: Correspondence[];
    picks: PickId[];
    root: string;
    ignoredRootClasses: string[];
};

export type Section = { id: string; boards: Board[] };

const homeCorrespondences: Record<string, Correspondence[]> = {
    'Home-2-Notifications': [
        { original: '.nls > div.nr:nth-child(4)', live: '.nls > a.nr:nth-child(4)' },
        { original: '.nls > div.nr:nth-child(5)', live: '.nls > a.nr:nth-child(5)' },
    ],
    'Home-8-Applicant': [{ original: '.vh-h > span.av', live: '.vh-h > a.av' }],
};

export const sections: Section[] = [{
    id: 'home',
    boards: allHomeBoards.map(board => ({
        id: board.id, file: board.file, original: board.id === 'Home-1920-Home' ? null : board.file,
        route: `/home/${board.id}`, width: board.width, height: board.height,
        role: board.kind, fixture: board.id, correspondences: homeCorrespondences[board.id] ?? [], picks: ['8B'],
        root: '.vh, .vp', ignoredRootClasses: ['frame', 'loa', 'guest'],
    })),
}];
