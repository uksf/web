import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Info } from '../../src/info';
import { boardDocument, bundleCss } from './home';

export function writeInfoBoard(file: string, fixture: string, width: number, height: number) {
    const markup = renderToStaticMarkup(createElement(Info, { phone: fixture.startsWith('Mobile-'), about: fixture === 'Info-2-About', docs: ['Mobile-25-Phone-Docs', 'Mobile-26-Phone-Docs-document', 'Info-3-Docs', 'Info-4-Docs-folder', 'Info-5-Docs-document', 'Info-6-Docs-editing', 'Info-7-Docs-new-folder', 'Info-16-Docs-new-document', 'Info-19-Docs-tree-hidden'].includes(fixture), editing: fixture === 'Info-6-Docs-editing', folder: fixture === 'Info-4-Docs-folder', document: ['Mobile-26-Phone-Docs-document', 'Info-5-Docs-document', 'Info-6-Docs-editing', 'Info-19-Docs-tree-hidden'].includes(fixture), treeHidden: fixture === 'Info-19-Docs-tree-hidden', newFolder: fixture === 'Info-7-Docs-new-folder', newDocument: fixture === 'Info-16-Docs-new-document', boards: ['Mobile-27-Phone-Boards', 'Info-8-Boards', 'Info-9-Boards-menu', 'Info-10-Board-create', 'Info-17-Boards-empty'].includes(fixture), boardMenu: fixture === 'Info-9-Boards-menu', emptyBoards: fixture === 'Info-17-Boards-empty', deniedBoard: fixture === 'Info-18-Board-access-denied', newBoard: fixture === 'Info-10-Board-create', card: ['Info-12-Card-details', 'Mobile-29-Phone-Card-details'].includes(fixture), kanban: ['Info-12-Card-details', 'Mobile-29-Phone-Card-details', 'Mobile-28-Phone-Board', 'Info-11-Board', 'Info-13-Board-settings'].includes(fixture), boardSettings: fixture === 'Info-13-Board-settings' }));
    const sand = readFileSync(fixture === 'Info-2-About' ? 'src/info-about-sand.json' : fixture === 'Mobile-24-Phone-Information' ? 'src/info-phone-sand.json' : fixture === 'Mobile-25-Phone-Docs' ? 'src/info-phone-docs-sand.json' : fixture === 'Mobile-26-Phone-Docs-document' ? 'src/info-phone-document-sand.json' : fixture === 'Mobile-27-Phone-Boards' ? 'src/info-phone-boards-sand.json' : fixture === 'Mobile-28-Phone-Board' ? 'src/info-phone-kanban-sand.json' : fixture === 'Mobile-29-Phone-Card-details' ? 'src/info-phone-card-sand.json' : 'src/info-sand.json', 'utf8');
    const dir = 'design/regenerated/screens';
    mkdirSync(dir, { recursive: true });
    writeFileSync('design/regenerated/info.css', bundleCss().replace('*,*::before', "@import url('/src/info.css');\n*,*::before"));
    const path = join(dir, file);
    const document = boardDocument(markup, width, height, sand).replaceAll('../home.css', '../info.css');
    writeFileSync(path, fixture === 'Info-6-Docs-editing' ? document.replace('</body>', '<script type="module" src="/src/info-board-editor.ts"></script></body>') : document);
    return path;
}
