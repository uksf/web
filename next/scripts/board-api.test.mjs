import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after, before } from 'node:test';
import { boardApiUrl, boardRoot, existingBoardOrigin, findSharedBoardServer, originFor, portOf } from './board.mjs';
import { launch, occupy, reservePortBlock, start } from './board-test-tools.mjs';

const { base } = await reservePortBlock();
const configured = `http://localhost:${base + 90}`;
const alsoConfigured = `http://localhost:${base + 91}`;
const notCopied = ['design', 'dist', 'test-results', 'node_modules'];
let checkout;

before(() => {
    checkout = realpathSync(mkdtempSync(join(tmpdir(), 'board-api-')));
    for (const name of readdirSync(boardRoot)) if (!notCopied.includes(name) && !name.startsWith('.env')) cpSync(join(boardRoot, name), join(checkout, name), { recursive: true });
    cpSync(join(boardRoot, 'node_modules'), join(checkout, 'node_modules'), { recursive: true, verbatimSymlinks: true, filter: path => !path.startsWith(join(boardRoot, 'node_modules/.vite')) });
});
after(() => rmSync(checkout, { recursive: true, force: true, maxRetries: 5 }));

test('an ordinary Vite server on the default port is skipped, and BOARD_URL refuses it', async t => {
    const origin = await start(t, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1'], {}, checkout).match(/Local: +(http:\S+)\//);
    assert.notEqual(await findSharedBoardServer(portOf(origin)), origin);
    await assert.rejects(existingBoardOrigin(origin), /without a board identity.*bun run board/);
});

for (const [index, { name, file, exported }] of [
    { name: 'nowhere' },
    { name: 'in .env.development.local', file: configured },
    { name: 'as an exported variable', exported: configured },
    { name: 'in a file and as a different exported variable', file: configured, exported: alsoConfigured }
].entries()) {
    test(`with VITE_API_URL set ${name}, the app tests stay inside their API mocks`, async t => {
        const port = base + index * 20;
        const escaped = [];
        for (const api of [base + 90, base + 91]) await occupy(t, api, (request, response) => { escaped.push(`${request.method} ${request.headers.host}${request.url}`); response.writeHead(404).end(); });
        const envFile = join(checkout, '.env.development.local');
        t.after(() => rmSync(envFile, { force: true }));
        if (file) writeFileSync(envFile, `VITE_API_URL=${file}\n`);
        const origin = await launch(t, port, { VITE_API_URL: exported }, checkout).origin;
        assert.equal(origin, originFor(port));
        for (const [reuse, env] of [['automatic reuse', { BOARD_PORT: String(port), BOARD_URL: undefined }], ['BOARD_URL', { BOARD_URL: origin }], ['its own server', { BOARD_PORT: String(port + 10), BOARD_URL: undefined }]]) {
            await t.test(reuse, async t => {
                const run = start(t, ['node_modules/@playwright/test/cli.js', 'test', 'test/app/board-api.spec.ts', '--reporter=line'], { VITE_API_URL: exported, DEBUG: 'pw:webserver', ...env }, checkout);
                const code = await run.exited;
                assert.deepEqual(escaped, []);
                assert.equal(code, 0, run.output());
                assert.equal(run.output().includes('Starting WebServer'), reuse === 'its own server', run.output());
            });
        }
    });
}

for (const { host, port } of [
    { host: 'localhost', port: base + 80 },
    { host: 'localhost', port: portOf(boardApiUrl) },
    { host: '127.0.0.1', port: base + 82 }
]) {
    test(`with BOARD_URL on ${host}:${port}, the passkey and API mock tests pass`, async t => {
        const origin = await launch(t, port, {}, checkout).origin;
        if (port === portOf(boardApiUrl) && origin !== originFor(port)) return t.skip(`port ${port} is taken`);
        const run = start(t, ['node_modules/@playwright/test/cli.js', 'test', 'test/app/board-api.spec.ts', 'test/app/login.spec.ts', 'test/app/login-passkey.spec.ts', '--reporter=line'], { BOARD_URL: `http://${host}:${port}` }, checkout);
        assert.equal(await run.exited, 0, run.output());
    });
}
