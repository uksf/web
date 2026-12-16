import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

const limit = 240;
const folders = ['src/app/pages/ops-missions', 'src/app/pages/ops-servers'];
const sharedRouteTabs = 'src/app/pages/ops-servers/ops-frame.tsx';

test('operations TSX files have no line of 240 characters or more', () => {
    const long = folders.flatMap(folder => readdirSync(folder).filter(name => name.endsWith('.tsx')).map(name => join(folder, name).replaceAll('\\', '/')))
        .filter(file => file !== sharedRouteTabs)
        .flatMap(file => readFileSync(file, 'utf8').split(/\r?\n/).flatMap((line, index) => line.length >= limit ? [`${file}:${index + 1} is ${line.length} characters`] : []));
    expect(long).toEqual([]);
});
