import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { NEXT_SECTIONS, NEXT_TABLE, nextRoutes, webRoutes } from "./surface-lib.mjs";

const ts = createRequire(fileURLToPath(new URL("../../../../package.json", import.meta.url)))("typescript");

function fixture(files, file) {
  const key = file.replaceAll("\\", "/").replace(/^[A-Za-z]:/, "");
  if (!(key in files)) throw new Error(`no fixture ${file}`);
  return files[key];
}

function routes(files) {
  return [...webRoutes(ts, "/app", (file) => fixture(files, file))].sort();
}

test("web routes follow children, lazy routes, quoted keys, and redirects", () => {
  const app = `export const appRoutes = [
    { path: '', redirectTo: 'home', pathMatch: 'full' },
    { 'path': 'home', component: C },
    { path: 'admin', loadChildren: () => import('./admin.routes').then(m => m.ADMIN_ROUTES) },
    { path: 'old', redirectTo: '/home' },
    { path: '**', redirectTo: 'home' }
  ];`;
  const admin = `export const ADMIN_ROUTES = [{ path: '', component: P, children: [{ path: '', redirectTo: 'logs', pathMatch: 'full' }, { path: 'logs', component: L }] }];`;
  assert.deepEqual(routes({ "/app/app.routes.ts": app, "/app/admin.routes.ts": admin }), ["web:/", "web:/**", "web:/admin", "web:/admin/logs", "web:/home", "web:/old"]);
});

test("web routes refuse shapes the parser cannot enumerate", () => {
  const refuse = (body, message) => assert.throws(() => routes({ "/app/app.routes.ts": `const childRoutes = [{ path: 'x', component: C }]; const p = 'probe'; export const appRoutes = [${body}];` }), message);
  refuse("{ path: p, component: C }", /route path is not a string literal/);
  refuse("{ path: 'home', component: C, children: childRoutes }", /children is not an array literal/);
  refuse("...childRoutes", /route is not an object literal/);
  refuse("{ matcher: m, component: C }", /unsupported route property/);
  refuse("{ path: 'a', loadChildren: loader }", /cannot read loadChildren/);
  refuse("{ path: 'chat', outlet: 'aux', component: C }", /unsupported route property/);
});

test("web routes list a parent route that has a component and children", () => {
  assert.deepEqual(routes({ "/app/app.routes.ts": "export const appRoutes = [{ path: 'parent', component: P, children: [{ path: 'child', component: C }] }];" }), ["web:/parent", "web:/parent/child"]);
});

const nextTable = `import { lazy } from 'react';\n${NEXT_TABLE[0]}\nfunction lazyElement(node) { return node; }\n${NEXT_TABLE[1]}`;
const nextSections = `import type { ComponentType } from 'react';\n${NEXT_SECTIONS.join("\n")}`;
const nextPaths = "export const redirects: [string, string][] = [['/', '/a'], ...['x', 'y'].map(p => [`/a/${p}`, '/a'] as [string, string])];";

function next(files) {
  const all = { "/n/route-table.tsx": nextTable, "/n/section-routes.ts": nextSections, "/n/route-paths.ts": nextPaths, ...files };
  return [...nextRoutes(ts, "/n", (file) => fixture(all, file), Object.keys(files).filter((file) => file.startsWith("/n/pages/")))].sort();
}

test("next routes list section routes, redirects, and the catch-all", () => {
  const section = "import type { SectionRoutes } from '../../section-routes';\nimport { P, Q } from './p';\nimport Def from './d';\nconst base = '/b/:id';\nconst more = (owner: string): SectionRoutes => [[`${owner}/edit`, Q]];\nexport const routes: SectionRoutes = [['/b', P], [base, Def], ...more(base)];";
  assert.deepEqual(next({ "/n/pages/b/routes.tsx": section }), ["next:/", "next:/**", "next:/a/x", "next:/a/y", "next:/b", "next:/b/:id", "next:/b/:id/edit"]);
});

test("next routes refuse shapes the reader cannot enumerate", () => {
  const table = (from, to) => {
    assert.ok(nextTable.includes(from), `fixture lacks ${from}`);
    return { "/n/route-table.tsx": nextTable.replace(from, to) };
  };
  const known = /appRoutes is not the known route table/;
  assert.throws(() => next(table(",\n        { path: '*', element: to('/home') }", "")), known);
  assert.throws(() => next(table("...redirects.map(([path, target]) => ({ path, element: to(target) })),", "...pages.filter(([path]) => !sectionRoutes.some(([working]) => working === path)).map(([path, section]) => ({ path, element: placeholder(section) })),\n        ...redirects.map(([path, target]) => ({ path, element: to(target) })),")), known);
  assert.throws(() => next(table("{ element: <Guard />", "{ path: '/extra', element: <Extra /> }, { element: <Guard />")), known);
  assert.throws(() => next({ "/n/route-paths.ts": "export const pages = [['/hidden', 'A']];\nexport const redirects: [string, string][] = [['/', '/a']];" }), /pages is not a route source/);
  assert.throws(() => next(table("import.meta.env.DEV ?", "true ?")), known);
  assert.throws(() => next({ "/n/section-routes.ts": "export const sectionRoutes = [];" }), /not the eager glob/);
  assert.throws(() => next({ "/n/section-routes.ts": `// ${NEXT_SECTIONS[1]}\nexport type SectionRoutes = [path: string, page: ComponentType][];\nexport const sectionRoutes: SectionRoutes = [];` }), /not the eager glob/);
  assert.throws(() => next({ "/n/section-routes.ts": nextSections.replace("'./pages/*/routes.tsx'", "'./pages/* /routes.tsx'") }), /not the eager glob/);
  assert.throws(() => next({ "/n/pages/b/routes.tsx": "import { id } from './ids';\nimport { P } from './p';\nexport const routes = [[`/${id}`, P]];" }), /routes\.tsx: unsupported syntax: template value that is not a string/);
  assert.throws(() => next({ "/n/pages/b/routes.tsx": "import { on } from './flags';\nimport { P } from './p';\nexport const routes = [[on ? '/a' : '/b', P]];" }), /routes\.tsx: unsupported syntax: ConditionalExpression/);
  assert.throws(() => next({ "/n/pages/b/routes.tsx": "import { P } from './p';\nexport const routes = [[pathFor(), P]];" }), /routes\.tsx: unsupported syntax: unknown identifier: pathFor/);
  assert.throws(() => next({ "/n/pages/b/routes.tsx": "export const routes = [['b', 1]];" }), /routes\.tsx: unsupported syntax: \w+: 1$/);
  assert.throws(() => next({ "/n/pages/b/routes.tsx": "export const routes = [['b', 'x']];" }), /routes is not a list of \[path, value\] pairs/);
});

test("next routes read route files without running them", () => {
  const trap = "(() => { throw new Error('RAN-ROUTE-SOURCE'); })();";
  const section = "import { P } from './p';\nexport const routes = [['/b', P]];";
  assert.throws(() => next({ "/n/route-paths.ts": `${nextPaths}\n${trap}` }), /^Error: [\\/]n[\\/]route-paths\.ts: unsupported syntax: top-level statement: \(\(\) =>/);
  assert.throws(() => next({ "/n/pages/b/routes.tsx": `${section}\n${trap}` }), /^Error: [\\/]n[\\/]pages[\\/]b[\\/]routes\.tsx: unsupported syntax: top-level statement: \(\(\) =>/);
  assert.deepEqual(next({ "/n/pages/b/routes.tsx": section }), ["next:/", "next:/**", "next:/a/x", "next:/a/y", "next:/b"]);
  assert.throws(() => next({ "/n/route-paths.ts": `${nextPaths}\nexport const pages = [['/old', 'A']];`, "/n/pages/b/routes.tsx": section }), /pages is not a route source/);
});

test("web routes read only the exported route array", () => {
  assert.deepEqual(routes({ "/app/app.routes.ts": "export const appRoutes = [{ path: 'new', component: C }]; function f() { const appRoutes = []; }" }), ["web:/new"]);
  assert.throws(() => routes({ "/app/app.routes.ts": "const appRoutes = [{ path: 'new', component: C }];" }), /expected one exported array literal appRoutes, found 0/);
});
