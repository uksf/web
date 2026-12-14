import { mkdirSync, writeFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { OpsServers } from '../../src/ops-servers';
import sand from '../../src/ops-servers-sand.json';
import { paintCanvas } from '../../src/ui/paint';
import { bundleCss } from './home';

const sectionCss = ['public-home', 'sign-in', 'sign-in-widths', 'public-about', 'ops-servers-reset', 'ops-servers-base', 'ops-servers-page', 'ops-servers-detail', 'ops-servers-small', 'ops-servers-controls'];

export function writeOpsServersBoard(file: string, fixture: string, width: number, height: number) {
    const markup = renderToStaticMarkup(createElement(OpsServers, { id: fixture }));
    const css = `${sectionCss.map(name => `@import url('/src/ui/${name}.css');`).join('\n')}\n${bundleCss()}`;
    const document = `<!doctype html><html lang="en"><head><meta charset="utf-8"><link rel="stylesheet" href="../ops-servers.css"><script src="../../originals/screens/support.js"></script></head><body><x-dc><helmet><link rel="stylesheet" href="../ops-servers.css"></helmet>${markup}</x-dc><script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${width},"height":${height}}}'>
const sand = ${JSON.stringify(sand)};
${paintCanvas.toString()}
class Component extends DCLogic {
  componentDidMount() { document.querySelectorAll('canvas[data-ops-sand]').forEach(canvas => paintCanvas(canvas, sand[canvas.dataset.opsSand])); }
  renderVals() { return {}; }
}
</script></body></html>`;
    mkdirSync('design/regenerated/screens', { recursive: true });
    writeFileSync('design/regenerated/ops-servers.css', css);
    const path = `design/regenerated/screens/${file}`;
    writeFileSync(path, document);
    return path;
}
