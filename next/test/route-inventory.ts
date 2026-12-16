import { readdirSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { redirects, samplePath } from '../src/app/route-paths';

const pagesDirectory = new URL('../src/app/pages/', import.meta.url);
const anyImport = new Proxy({}, { get: (_, name) => name === '__esModule' ? true : String(name) });

function sectionPaths(section: string): string[] {
    const source = readFileSync(new URL(`${section}/routes.tsx`, pagesDirectory), 'utf8');
    const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } });
    const module = { exports: {} as { routes?: [string, unknown][] } };
    new Function('require', 'module', 'exports', outputText)(() => anyImport, module, module.exports);
    return (module.exports.routes ?? []).map(([path]) => path);
}

export function registeredPaths(): string[] {
    return readdirSync(pagesDirectory, { withFileTypes: true })
        .filter(entry => entry.isDirectory() && readdirSync(new URL(entry.name, pagesDirectory)).includes('routes.tsx'))
        .flatMap(entry => sectionPaths(entry.name));
}

export function everyPath(): string[] {
    return [...registeredPaths(), ...redirects.map(([path]) => path)].map(samplePath);
}
