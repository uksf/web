import { mkdirSync, writeFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { OpsMissions } from '../../src/ops-missions';
import sand from '../../src/ops-missions-sand.json';
import { paintCanvas } from '../../src/ui/paint';
import { bundleCss } from './home';

const css = ['ops-shell', 'ops-missions-campaign', 'ops-missions-list', 'ops-missions-phone', 'ops-missions-scroll'].map(name => `@import url('/src/ui/${name}.css');`).join('\n');

export function writeOpsMissionsBoard(file: string, fixture: string, width: number, height: number) {
    const markup = renderToStaticMarkup(createElement(OpsMissions, { id: fixture }));
    const editor = markup.includes('data-rich-text') ? '<script type="module" src="/src/ops-board-editor.ts"></script>' : '';
    const document = `<!doctype html><html lang="en"><head><meta charset="utf-8"><link rel="stylesheet" href="../ops-missions.css"><script src="../../originals/screens/support.js"></script></head><body><x-dc><helmet><link rel="stylesheet" href="../ops-missions.css"></helmet>${markup}</x-dc><script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${width},"height":${height}}}'>
const sand = ${JSON.stringify(sand)};
${paintCanvas.toString()}
class Component extends DCLogic {
  componentDidMount() { document.querySelectorAll('canvas[data-ops-sand]').forEach(canvas => paintCanvas(canvas, sand[canvas.dataset.opsSand])); }
  renderVals() { return {}; }
}
</script>${editor}</body></html>`;
    mkdirSync('design/regenerated/screens', { recursive: true });
    writeFileSync('design/regenerated/ops-missions.css', `${css}\n${bundleCss()}`);
    const path = `design/regenerated/screens/${file}`;
    writeFileSync(path, document);
    return path;
}
