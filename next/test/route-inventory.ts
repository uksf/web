import { readdirSync, readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { redirects, samplePath } from '../src/app/route-paths';

const pagesDirectory = new URL('../src/app/pages/', import.meta.url);
const anyImport = new Proxy({}, { get: (_, name) => String(name) });

function sectionPaths(section: string): string[] {
    const source = stripTypeScriptTypes(readFileSync(new URL(`${section}/routes.tsx`, pagesDirectory), 'utf8'));
    const body = source
        .replace(/^import\s*\{([^}]*)\}\s*from\s*'[^']+';/gm, (_, names: string) => `const {${names}} = anyImport;`)
        .replace(/^export const /gm, 'const ');
    const routes = new Function('anyImport', `${body}\nreturn routes;`)(anyImport) as [string, unknown][];
    return routes.map(([path]) => path);
}

export function registeredPaths(): string[] {
    return readdirSync(pagesDirectory, { withFileTypes: true })
        .filter(entry => entry.isDirectory() && readdirSync(new URL(entry.name, pagesDirectory)).includes('routes.tsx'))
        .flatMap(entry => sectionPaths(entry.name));
}

export function everyPath(): string[] {
    return [...registeredPaths(), ...redirects.map(([path]) => path)].map(samplePath);
}
