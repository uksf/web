import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { CommandRequests } from '../../src/command-requests';
import { boardDocument, bundleCss } from './home';

export function writeCommandRequestsBoard(file: string, fixture: string, width: number, height: number) {
    const markup = renderToStaticMarkup(createElement(CommandRequests, { id: fixture }));
    const particles = JSON.parse(readFileSync('src/particles.json', 'utf8'));
    const extra = JSON.parse(readFileSync('src/sand-extra.json', 'utf8'));
    const requestSand = JSON.parse(readFileSync('src/command-requests-sand.json', 'utf8'));
    const sand = JSON.stringify({ ...particles, ...extra, ...requestSand });
    const dir = 'design/regenerated/screens';
    mkdirSync(dir, { recursive: true });
    writeFileSync('design/regenerated/command-requests.css', bundleCss().replace('#dc-root>.sc-host{display:contents}', '').replace('*,*::before', "@import url('/src/command-requests.css');\n@import url('/src/command-requests-dialog.css');\n@import url('/src/command-requests-history.css');\n@import url('/src/command-requests-phone.css');\n@import url('/src/command-requests-sheet.css');\n@import url('/src/command-requests-new.css');\n@import url('/src/command-requests-member-background.css');\n@import url('/src/command-org-training-grid.css');\n@import url('/src/command-org-phone-training-request.css');\n*,*::before"));
    const path = join(dir, file);
    writeFileSync(path, boardDocument(markup, width, height, sand).replaceAll('../home.css', '../command-requests.css'));
    return path;
}
