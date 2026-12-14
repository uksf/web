import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DialogsPage } from '../../src/dialogs';
import { boardDocument, bundleCss } from './home';

export function writeDialogBoard(file: string, fixture: string, width: number, height: number) {
    const markup = renderToStaticMarkup(createElement(DialogsPage, { id: fixture }));
    const particles = JSON.parse(readFileSync('src/particles.json', 'utf8'));
    const extra = JSON.parse(readFileSync('src/sand-extra.json', 'utf8'));
    const sand = JSON.stringify({ ...particles, ...extra });
    const dir = 'design/regenerated/screens';
    mkdirSync(dir, { recursive: true });
    mkdirSync('design/regenerated', { recursive: true });
    writeFileSync('design/regenerated/home.css', bundleCss());
    const path = join(dir, file);
    writeFileSync(path, boardDocument(markup, width, height, sand));
    return path;
}
