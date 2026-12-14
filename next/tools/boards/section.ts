import { mkdirSync, writeFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactElement } from 'react';
import { paintCanvas } from '../../src/ui/paint';
import { bundleCss } from './home';

const publicCss = ['/src/ui/public-home.css', '/src/ui/sign-in.css', '/src/ui/sign-in-widths.css', '/src/ui/public-about.css', '/src/ui/select.css'];

export function writeSectionBoard(section: string, css: string[], sand: Record<string, unknown>, file: string, element: ReactElement, width: number, height: number) {
    const markup = renderToStaticMarkup(element);
    const imports = [...css, ...publicCss].map(path => `@import url('${path}');`).join('\n');
    const document = `<!doctype html><html lang="en"><head><meta charset="utf-8"><link rel="stylesheet" href="../${section}.css"><script src="../../originals/screens/support.js"></script></head><body><x-dc><helmet><link rel="stylesheet" href="../${section}.css"></helmet>${markup}</x-dc><script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${width},"height":${height}}}'>
const sand = ${JSON.stringify(sand)};
${paintCanvas.toString()}
class Component extends DCLogic {
  componentDidMount() { document.querySelectorAll('canvas[data-section-sand]').forEach(canvas => paintCanvas(canvas, sand[canvas.dataset.sectionSand])); }
  renderVals() { return {}; }
}
</script></body></html>`;
    mkdirSync('design/regenerated/screens', { recursive: true });
    writeFileSync(`design/regenerated/${section}.css`, `${imports}\n${bundleCss()}`);
    const path = `design/regenerated/screens/${file}`;
    writeFileSync(path, document);
    return path;
}
