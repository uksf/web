import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { boardApiUrl, boardRoot, cacheDirFor, entryPath, existingBoardOrigin, findSharedBoardServer, identityPath, inspectBoardServer, originFor, portOf, portsFrom } from './board.mjs';
import { launch, occupy, reservePortBlock, start } from './board-test-tools.mjs';

const viteBin = join(boardRoot, 'node_modules/vite/bin/vite.js');
const { base: portBase } = await reservePortBlock();
const { base: secondBase } = await reservePortBlock();

const healthyIdentity = { root: boardRoot, apiUrl: boardApiUrl, development: true, owned: false };
const answerWith = identity => (request, response) => {
    const asksIdentity = request.url === identityPath;
    response.setHeader('content-type', asksIdentity ? 'application/json' : 'text/javascript');
    response.end(asksIdentity ? JSON.stringify(identity) : 'export {};');
};
const answerAsBoard = answerWith(healthyIdentity);

test('two Vite servers of one checkout run on separate ports without a command lock clash', async t => {
    for (const port of [portBase, portBase + 1]) {
        const server = start(t, [viteBin, '--host', '127.0.0.1', '--port', String(port), '--strictPort']);
        assert.equal(await server.match(/(http:\S+)\//), originFor(port));
    }
    for (const port of [portBase, portBase + 1]) assert.equal((await fetch(`${originFor(port)}/src/main.tsx`)).status, 200);
});

test('a command lock left by a dead process does not block a start on the same port', async t => {
    const port = portBase + 5;
    const lockDir = join(boardRoot, cacheDirFor(port), 'lock');
    const dead = spawn(process.execPath, ['-e', '']);
    await once(dead, 'exit');
    mkdirSync(lockDir, { recursive: true });
    const record = { command: 'dev', root: boardRoot, configFile: join(boardRoot, 'vite.config.ts'), mode: 'development', pid: dead.pid, urls: null };
    writeFileSync(join(lockDir, 'dead.json'), JSON.stringify(record));
    const server = start(t, [viteBin, '--host', '127.0.0.1', '--port', String(port), '--strictPort']);
    assert.equal(await server.match(/(http:\S+)\//), originFor(port));
    const pids = readdirSync(lockDir).filter(file => file.endsWith('.json')).map(file => JSON.parse(readFileSync(join(lockDir, file), 'utf8')).pid);
    assert.deepEqual([...new Set(pids)], [server.child.pid]);
});

test('the launcher reuses a healthy shared server and exits', async t => {
    const port = portBase + 10;
    assert.equal(await launch(t, port).origin, originFor(port));
    const second = launch(t, port);
    assert.equal(await second.origin, originFor(port));
    assert.equal(await second.exited, 0);
    assert.equal(await findSharedBoardServer(port), originFor(port));
});

test('launchers that start together on one port get separate healthy servers', async t => {
    const port = portBase + 20;
    const origins = await Promise.all([1, 2, 3].map(() => launch(t, port, { BOARD_OWNED: '1' }).origin));
    assert.deepEqual(origins.sort(), [originFor(port), originFor(port + 1), originFor(port + 2)]);
    for (const origin of origins) assert.deepEqual(await inspectBoardServer(origin), { listening: true, problem: null, owned: true });
    assert.equal(await findSharedBoardServer(port), null);
    assert.equal(await existingBoardOrigin(`${origins[0]}/`), origins[0]);
});

test('an owned server stops when its owner closes stdin', async t => {
    const port = portBase + 30;
    const server = launch(t, port, { BOARD_OWNED: '1' });
    await server.origin;
    server.child.stdin.end();
    assert.equal(await server.exited, 0);
    assert.equal((await inspectBoardServer(originFor(port))).listening, false);
});

test('a server of another checkout or a hung server is skipped, and BOARD_URL refuses it with the reason', async t => {
    const port = portBase + 40;
    await occupy(t, port, (request, response) => {
        response.setHeader('content-type', 'application/json');
        response.end(request.url === identityPath ? JSON.stringify({ root: '/other/next', apiUrl: null, owned: false }) : '{}');
    });
    await occupy(t, port + 1, () => {});
    assert.equal(await launch(t, port).origin, originFor(port + 2));
    await assert.rejects(existingBoardOrigin(originFor(port)), ({ message }) => message.includes(`it serves /other/next, not ${boardRoot}.`));
    await assert.rejects(existingBoardOrigin(originFor(port + 3)), /ECONNREFUSED/);
});

for (const [index, { name, identity, problem }] of [
    { name: 'a healthy development server', identity: {}, problem: null },
    { name: 'a server with another API address', identity: { apiUrl: 'http://localhost:5999' }, problem: /its API address is http:\/\/localhost:5999, not http:\/\/localhost:5500/ },
    { name: 'a server without an API address', identity: { apiUrl: null }, problem: /its API address is unset, not http:\/\/localhost:5500/ },
    { name: 'a stale production server', identity: { development: false }, problem: /it does not serve the development-only board routes/ },
    { name: 'a stale server that does not report its mode', identity: { development: undefined }, problem: /it does not serve the development-only board routes/ }
].entries()) {
    test(`${name} is ${problem ? 'skipped for a fresh start, and BOARD_URL refuses it' : 'reused'}`, async t => {
        const port = secondBase + 80 + index * 3;
        await occupy(t, port, answerWith({ ...healthyIdentity, ...identity }));
        assert.equal(await findSharedBoardServer(port), problem ? null : originFor(port));
        assert.equal(await launch(t, port).origin, originFor(problem ? port + 1 : port));
        if (problem) await assert.rejects(existingBoardOrigin(originFor(port)), problem);
        else assert.equal(await existingBoardOrigin(originFor(port)), originFor(port));
    });
}

for (const [index, { name, entry, problem }] of [
    { name: 'a hanging body', entry: response => { response.writeHead(200, { 'content-type': 'text/javascript' }); response.write('import '); }, problem: /timeout/ },
    { name: 'an interrupted body', entry: response => { response.writeHead(200, { 'content-type': 'text/javascript', 'content-length': '100' }); response.write('import ', () => response.destroy()); }, problem: /other side closed|terminated/ },
    { name: 'an empty 204', entry: response => response.writeHead(204).end(), problem: /src\/main\.tsx answered 204 without a complete JavaScript module/ },
    { name: 'an empty 200', entry: response => response.writeHead(200, { 'content-type': 'text/javascript' }).end(), problem: /src\/main\.tsx answered 200 without a complete JavaScript module/ },
    { name: 'a partial 206', entry: response => response.writeHead(206, { 'content-type': 'text/javascript', 'content-range': 'bytes 0-6/900' }).end('import '), problem: /src\/main\.tsx answered 206 without a complete JavaScript module/ },
    { name: 'a cut-off statement', entry: response => response.writeHead(200, { 'content-type': 'text/javascript' }).end('import '), problem: /src\/main\.tsx answered 200 without a complete JavaScript module/ },
    { name: 'HTML labelled as JavaScript', entry: response => response.writeHead(200, { 'content-type': 'text/javascript' }).end('<!doctype html><p>hi</p>'), problem: /src\/main\.tsx answered 200 without a complete JavaScript module/ },
    { name: 'only a comment', entry: response => response.writeHead(200, { 'content-type': 'text/javascript' }).end('// starting'), problem: /src\/main\.tsx answered 200 without a complete JavaScript module/ },
    { name: 'an HTML fallback', entry: response => response.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html>'), problem: /src\/main\.tsx answered 200 without a complete JavaScript module/ },
    { name: 'complete JavaScript', entry: response => response.writeHead(200, { 'content-type': 'text/javascript' }).end('export {};'), problem: null }
].entries()) {
    test(`a server that answers the entry module with ${name} is ${problem ? 'refused' : 'reused'}`, async t => {
        const port = secondBase + index * 2;
        await occupy(t, port, (request, response) => {
            if (request.url !== identityPath) return entry(response);
            answerAsBoard(request, response);
        });
        assert.equal(await findSharedBoardServer(port), problem ? null : originFor(port));
        if (problem) await assert.rejects(existingBoardOrigin(originFor(port)), problem);
        else assert.equal(await existingBoardOrigin(originFor(port)), originFor(port));
    });
}

test('a fidelity report written during a run does not reload the open pages', async t => {
    const port = portBase + 60;
    const origin = await launch(t, port, { BOARD_OWNED: '1' }).origin;
    const client = await (await fetch(`${origin}/@vite/client`)).text();
    const token = /const wsToken = "([^"]+)"/.exec(client)[1];
    const socket = new WebSocket(`${origin.replace('http', 'ws')}/?token=${token}`, 'vite-hmr');
    t.after(() => socket.close());
    const messages = [];
    socket.addEventListener('message', ({ data }) => messages.push(JSON.parse(data)));
    await once(socket, 'message');
    const report = join(boardRoot, `design/reports/board-test-${port}.html`);
    t.after(() => rmSync(report, { force: true }));
    writeFileSync(report, '<!doctype html>');
    await delay(1000);
    writeFileSync(report, '<!doctype html><title>report</title>');
    await delay(1000);
    assert.deepEqual(messages, [{ type: 'connected' }]);
});

for (const { name, args, taken, expected } of [
    { name: 'that moved up from a taken port', args: ['--port', String(portBase + 75)], taken: portBase + 75, expected: originFor(portBase + 76) },
    { name: 'on its requested port', args: ['--port', String(portBase + 80)], expected: originFor(portBase + 80) }
]) {
    test(`an ordinary Vite server ${name} is skipped, and BOARD_URL refuses it`, async t => {
        if (taken) await occupy(t, taken, (_request, response) => response.end());
        const origin = await start(t, [viteBin, '--host', '127.0.0.1', ...args]).match(/(http:\S+)\//);
        assert.equal(origin, expected);
        assert.equal(await findSharedBoardServer(portOf(origin)), null);
        await assert.rejects(existingBoardOrigin(origin), /without a board identity.*bun run board/);
    });
}

for (const { name, port, shared } of [
    { name: 'a free port', port: secondBase + 50 },
    { name: 'a shared board server', port: secondBase + 60, shared: true }
]) {
    test(`discovery passes an ordinary Vite server that is followed by ${name}`, async t => {
        const ordinary = start(t, [viteBin, '--host', '127.0.0.1', '--port', String(port), '--strictPort']);
        assert.equal(await ordinary.match(/(http:\S+)\//), originFor(port));
        if (shared) assert.equal(await launch(t, port + 1).origin, originFor(port + 1));
        assert.equal(await findSharedBoardServer(port), shared ? originFor(port + 1) : null);
        await assert.rejects(existingBoardOrigin(originFor(port)), /without a board identity.*bun run board/);
    });
}

for (const [index, { name, redirected }] of [
    { name: 'the identity request', redirected: [identityPath] },
    { name: 'the entry request', redirected: [entryPath] },
    { name: 'both requests', redirected: [identityPath, entryPath] },
    { name: 'no request', redirected: [] }
].entries()) {
    test(`a server that redirects ${name} to a healthy server is ${redirected.length ? 'refused' : 'reused'}`, async t => {
        const port = secondBase + 30 + index * 3;
        await occupy(t, port, (request, response) => {
            if (redirected.includes(request.url)) return response.writeHead(302, { location: `${originFor(port + 1)}${request.url}` }).end();
            answerAsBoard(request, response);
        });
        await occupy(t, port + 1, answerAsBoard);
        assert.equal(await findSharedBoardServer(port), originFor(redirected.length ? port + 1 : port));
        if (redirected.length) await assert.rejects(existingBoardOrigin(originFor(port)), /answered 302 without/);
        else assert.equal(await existingBoardOrigin(originFor(port)), originFor(port));
    });
}

test('BOARD_URL accepts only the loopback address of the launcher or its localhost alias', async t => {
    const port = secondBase + 45;
    await occupy(t, port, answerAsBoard);
    for (const url of [`http://localhost:${port}`, `http://LOCALHOST:${port}/home?tab=1`, `http://127.0.0.1:${port}/`]) assert.equal(await existingBoardOrigin(url), originFor(port));
    for (const url of [`https://localhost:${port}`, `http://board.example.test:${port}`, `http://[::1]:${port}`, `localhost:${port}`]) await assert.rejects(existingBoardOrigin(url), /must be an http URL on 127\.0\.0\.1 or localhost/);
});

test('discovery passes a hung listener and one that resets connections', async t => {
    const port = portBase + 90;
    await occupy(t, port, () => {});
    await occupy(t, port + 1, request => request.socket.resetAndDestroy());
    await launch(t, port + 2).origin;
    assert.equal(await findSharedBoardServer(port), originFor(port + 2));
});

test('the port of a URL on the HTTP default port is 80', () => {
    assert.equal(originFor(80), 'http://127.0.0.1');
    assert.equal(portOf(originFor(80)), 80);
    assert.equal(portOf(`${originFor(4319)}/home`), 4319);
});

test('ports that browsers prohibit are never tried', () => {
    assert.deepEqual(portsFrom(5999).slice(0, 2), [5999, 6001]);
    assert.deepEqual(portsFrom(6664).slice(0, 2), [6664, 6670]);
    assert.equal(portsFrom(6000)[0], 6001);
    assert.equal(portsFrom(10080)[0], 10081);
    assert.equal(portsFrom(4319).length, 100);
    assert.deepEqual(portsFrom(65534), [65534, 65535]);
});

test('the ports that are never tried are the ones that fetch refuses', async () => {
    const dispatcher = { dispatch() { throw new Error('port allowed'); } };
    const refused = [];
    for (let port = 1; port <= 65535; port++) {
        const { cause } = await fetch(`http://127.0.0.1:${port}`, { dispatcher }).catch(error => error);
        if (cause?.message === 'bad port') refused.push(port);
    }
    assert.ok(refused.includes(6000), `fetch refused ${refused.length} ports, but not 6000`);
    const skipped = Array.from({ length: 65535 }, (_, index) => index + 1).filter(port => portsFrom(port)[0] !== port);
    assert.deepEqual(skipped, refused);
});

for (const { requested, taken } of [{ requested: 5999, taken: true }, { requested: 6664, taken: true }, { requested: 80 }, { requested: 6000 }, { requested: 6697 }, { requested: 10080 }]) {
    test(`a launcher asked for ${taken ? 'the taken' : 'the privileged or prohibited'} port ${requested} serves on a port that browsers accept`, async t => {
        if (taken) await occupy(t, requested, () => {}).catch(error => { if (error.code !== 'EADDRINUSE') throw error; });
        const origin = await launch(t, requested, { BOARD_OWNED: '1' }).origin;
        assert.deepEqual(await inspectBoardServer(origin), { listening: true, problem: null, owned: true });
    });
}

for (const { name, chooseTaken } of [
    { name: 'only the last port, 65535', chooseTaken: () => [65535] },
    { name: 'the last two ports, 65534 and 65535', chooseTaken: () => [65534, 65535] },
    {
        name: 'a full search window of 100 ports',
        chooseTaken: async () => {
            const block = await reservePortBlock();
            await block.release();
            return portsFrom(block.base);
        }
    }
]) {
    test(`a launcher whose preferred ports are ${name}, all taken, serves on another port`, async t => {
        const taken = await chooseTaken();
        const occupied = [];
        for (const port of taken) {
            await occupy(t, port, (_request, response) => response.end(`listener ${port}`)).then(
                () => occupied.push(port),
                error => { if (error.code !== 'EADDRINUSE') throw error; }
            );
        }
        const origin = await launch(t, taken[0], { BOARD_OWNED: '1' }).origin;
        assert.ok(!occupied.includes(portOf(origin)), `${origin} belongs to an existing listener`);
        assert.deepEqual(await inspectBoardServer(origin), { listening: true, problem: null, owned: true });
        assert.equal((await fetch(`${origin}${entryPath}`)).status, 200);
        for (const port of occupied) assert.equal(await (await fetch(originFor(port))).text(), `listener ${port}`);
    });
}

test('a launcher that inherits NODE_ENV=production still serves the development-only board routes', async t => {
    const origin = await launch(t, secondBase + 70, { BOARD_OWNED: '1', NODE_ENV: 'production' }).origin;
    assert.match(await (await fetch(`${origin}${entryPath}`)).text(), /"DEV": true/);
});

test('a port block with a listener on one of its ports is not reserved', async t => {
    const free = await reservePortBlock();
    free.release();
    await occupy(t, free.base + 5, () => {});
    const next = await reservePortBlock();
    t.after(next.release);
    assert.notEqual(next.base, free.base);
});
