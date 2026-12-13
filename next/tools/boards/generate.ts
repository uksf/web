import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { Home } from '../../src/home';
import { paintCanvas } from '../../src/ui/paint';

const cssImports = [
    '/fonts/fonts.css',
    '/src/ui/tokens.css',
    '/src/ui/logo.css',
    '/src/home.css',
    '/src/ui/button.css',
    '/src/ui/card.css',
    '/src/ui/chip.css',
    '/src/ui/dialog.css',
    '/src/ui/empty.css',
    '/src/ui/field.css',
    '/src/ui/gallery.css',
    '/src/ui/list-detail.css',
    '/src/ui/shell.css',
    '/src/ui/states.css',
    '/src/ui/tabs.css',
    '/src/ui/title.css',
];

export function bundleCss() {
    const imports = cssImports.map(file => `@import url('${file}');`).join('\n');
    return `${imports}\n*,*::before,*::after{box-sizing:border-box}body{margin:0}.vh .fx{display:flex}#dc-root>.sc-host{display:contents}\n`;
}

export function boardDocument(markup: string, width: number, height: number, sand: string) {
    const paint = paintCanvas.toString();
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>UKSF · Home</title>
<script src="../../originals/screens/support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700;800&amp;family=JetBrains+Mono:wght@400;500;600;700&amp;display=swap">
<link rel="stylesheet" href="https://fonts.googleapis.com/icon?family=Material+Icons">
<link rel="stylesheet" href="../home.css">
<style>body{margin:0;background:#0c0b09}</style>
</helmet>
${markup}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${width},"height":${height}}}'>
const SAND = ${sand};
${paint}
class Component extends DCLogic {
  componentDidMount() {
    document.querySelectorAll('canvas[data-sand]').forEach((canvas) => {
      paintCanvas(canvas, SAND[canvas.getAttribute('data-sand')]);
    });
  }
  renderVals() { return {}; }
}
</script>
</body>
</html>
`;
}

export function writeHomeBoard(file: string, markup: string, width: number, height: number) {
    const dir = 'design/regenerated/screens';
    mkdirSync(dir, { recursive: true });
    mkdirSync('design/regenerated', { recursive: true });
    writeFileSync('design/regenerated/home.css', bundleCss());
    const sand = readFileSync('src/particles.json', 'utf8');
    const path = join(dir, file);
    writeFileSync(path, boardDocument(markup, width, height, sand));
    return path;
}

const markup = renderToStaticMarkup(createElement(Home));
const written = writeHomeBoard('Home-1-Home.dc.html', markup, 1440, 1388);
console.log(written);
