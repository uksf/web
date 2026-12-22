import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { origin } from '../origin';

test('a run that records the sweep reports a skipped test, not a passed one', () => {
    test.setTimeout(120_000);
    const nextRoot = join(dirname(fileURLToPath(import.meta.url)), '../..');
    const folder = mkdtempSync(join(tmpdir(), 'sweep-skip-'));
    const records = join(folder, 'records');
    const config = join(folder, 'playwright.config.mjs');
    writeFileSync(config, `export default ${JSON.stringify({ testDir: join(nextRoot, 'test'), outputDir: join(folder, 'results'), use: { baseURL: origin } })}`);
    try {
        const output = execFileSync('node', ['node_modules/@playwright/test/cli.js', 'test', 'app/sweep.spec.ts', '--config', config, '--reporter=json', '--workers=1', '--grep', '/login at 1440x900'], { cwd: nextRoot, encoding: 'utf8', env: { ...process.env, SWEEP_RECORD: records } });
        const { expected, skipped, unexpected } = JSON.parse(output).stats;
        expect({ expected, skipped, unexpected }).toEqual({ expected: 0, skipped: 1, unexpected: 0 });
        expect(readdirSync(records)).toEqual(['_login-1440x900.json']);
    } finally {
        rmSync(folder, { recursive: true, force: true });
    }
});
