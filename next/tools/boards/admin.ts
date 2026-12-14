import { mkdirSync, writeFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { AdminBoardPage } from '../../src/admin/admin';
import sand from '../../src/admin/sand.json';
import { paintCanvas } from '../../src/ui/paint';
import { bundleCss } from './home';

const adminCss = ['admin-frame', 'admin-lists', 'admin-tablet', 'admin-phone', 'admin-variables', 'admin-backups', 'admin-channels', 'admin-tools', 'admin-resources', 'admin-resources-small', 'select'];
const appCss = ['public-home', 'sign-in', 'sign-in-widths', 'public-about'];

export function writeAdminBoard(file: string, fixture: string, width: number, height: number) {
    const markup = renderToStaticMarkup(createElement(AdminBoardPage, { id: fixture }));
    const home = bundleCss();
    const split = home.indexOf('\n', home.lastIndexOf('@import'));
    const imports = (names: string[]) => names.map(name => `@import url('/src/ui/${name}.css');`).join('\n');
    const css = `${imports(appCss)}\n${home.slice(0, split)}\n${imports(adminCss)}${home.slice(split)}`;
    const document = `<!doctype html><html lang="en"><head><meta charset="utf-8"><link rel="stylesheet" href="../admin.css"><script src="../../originals/screens/support.js"></script></head><body><x-dc><helmet><link rel="stylesheet" href="../admin.css"></helmet>${markup}</x-dc><script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${width},"height":${height}}}'>
const sand = ${JSON.stringify(sand)};
${paintCanvas.toString()}
class Component extends DCLogic {
  componentDidMount() { document.querySelectorAll('canvas[data-admin-sand]').forEach(canvas => paintCanvas(canvas, sand[canvas.dataset.adminSand])); }
  renderVals() { return {}; }
}
</script></body></html>`;
    mkdirSync('design/regenerated/screens', { recursive: true });
    writeFileSync('design/regenerated/admin.css', css);
    const path = `design/regenerated/screens/${file}`;
    writeFileSync(path, document);
    return path;
}
