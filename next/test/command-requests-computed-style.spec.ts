import { expect, test } from '@playwright/test';
import { compareElements, elements } from './gate-utils';
import { sections } from './manifest';
import { applyPicks } from './picks';
import { renderPage } from './render';

const boards = sections.find(section => section.id === 'command-requests')!.boards;
for (const id of ['Cmd-01-Requests', 'Cmd-02-Requests-empty', 'Cmd-03-4-Request-dialog', 'Cmd-03-5-Request-dialog', 'Cmd-03-6-Request-dialog', 'Cmd-03-7-Request-dialog', 'Mobile-11-Tablet-Requests', 'Mobile-21-Phone-Requests', 'Mobile-40-Phone-New-request', 'Mobile-44-Phone-Request-position', 'Mobile-45-Phone-Request-unit-removal', 'Mobile-46-Phone-Request-medic', 'Mobile-47-Phone-Request-discharge', 'Mobile-49-Phone-Request-open', 'Mobile-50-Phone-Request-override', 'Mobile-51-Phone-History-open']) {
    test(`${id} matches non-custom computed styles`, async ({ browser }) => {
        const board = boards.find(item => item.id === id)!;
        const original = await renderPage(browser, `/design/originals/screens/${board.original}`, board.width, board.height);
        const generated = await renderPage(browser, `/design/regenerated/screens/${board.file}`, board.width, board.height);
        await applyPicks(original.page, board.picks);
        const left = await elements(original.page, true, board.correspondences.map(item => item.original), board.root);
        const right = await elements(generated.page, true, board.correspondences.map(item => item.live), board.root);
        expect(compareElements(left, right, true, board.correspondences, board.ignoredRootClasses)).toEqual([]);
        await original.context.close();
        await generated.context.close();
    });
}
