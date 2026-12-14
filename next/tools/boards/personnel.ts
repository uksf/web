import { mkdirSync, writeFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { Personnel } from '../../src/personnel';
import { personnelBoards } from '../../src/personnel-boards';
import sand from '../../src/personnel-sand.json';
import { paintCanvas } from '../../src/ui/paint';
import { bundleCss } from './home';

export function writePersonnelBoard(file: string, fixture: string, width: number, height: number) {
    const board = personnelBoards.find(item => item.id === fixture);
    if (!board) throw new Error(`Unknown personnel fixture: ${fixture}`);
    const markup = renderToStaticMarkup(createElement(Personnel, { view: board.view, width }));
    const own = ['guard', 'a', 'b', 'c'].map(name => `@import url('/src/ui/personnel-${name}.css');`).join('\n');
    const css = bundleCss().replace(/(@import[^\n]*\n)(?!@import)/, `$1${own}\n`);
    const document = `<!doctype html><html lang="en"><head><meta charset="utf-8"><link rel="stylesheet" href="../personnel.css"><script src="../../originals/screens/support.js"></script></head><body><x-dc><helmet><link rel="stylesheet" href="../personnel.css"></helmet>${markup}</x-dc><script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${width},"height":${height}}}'>
const sand = ${JSON.stringify({ [board.sand]: sand[board.sand] })};
${paintCanvas.toString()}
class Component extends DCLogic {
  componentDidMount() { document.querySelectorAll('canvas[data-personnel-sand]').forEach(canvas => paintCanvas(canvas, sand[canvas.dataset.personnelSand])); }
  renderVals() { return {}; }
}
</script></body></html>`;
    mkdirSync('design/regenerated/screens', { recursive: true });
    writeFileSync('design/regenerated/personnel.css', css);
    const path = `design/regenerated/screens/${file}`;
    writeFileSync(path, document);
    return path;
}
