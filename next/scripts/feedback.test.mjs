import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';

const token = 'secret-token-do-not-print';
const script = fileURLToPath(new URL('./feedback.mjs', import.meta.url));

function run(args, env = {}) {
    return new Promise(resolve => {
        const child = spawn(process.execPath, [script, ...args], {
            env: { ...process.env, UKSF_API_URL: env.UKSF_API_URL ?? '', UKSF_API_TOKEN: env.UKSF_API_TOKEN ?? '', ...env },
            stdio: ['ignore', 'pipe', 'pipe']
        });
        let stdout = '';
        let stderr = '';
        child.stdout.on('data', chunk => { stdout += chunk; });
        child.stderr.on('data', chunk => { stderr += chunk; });
        child.on('close', code => resolve({ code, stdout, stderr }));
    });
}

async function stub() {
    const hits = [];
    const bodies = [];
    const server = createServer(async (request, response) => {
        const chunks = [];
        for await (const chunk of request) chunks.push(chunk);
        if (chunks.length > 0) bodies.push(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        hits.push(`${request.method} ${request.url}`);
        const auth = request.headers.authorization ?? '';
        if (auth !== `Bearer ${token}`) {
            response.writeHead(401, { 'content-type': 'application/json' });
            response.end(JSON.stringify({ error: 'unauthorized' }));
            return;
        }
        if (request.url === '/feedback-captures' && request.method === 'GET') {
            response.writeHead(200, { 'content-type': 'application/json' });
            response.end(JSON.stringify([{ id: 'cap-1', status: 'queued', route: '/home' }]));
            return;
        }
        if (request.url === '/feedback-captures/cap-1' && request.method === 'GET') {
            response.writeHead(200, { 'content-type': 'application/json' });
            response.end(JSON.stringify({ id: 'cap-1', status: 'queued', route: '/home', screenshotContentType: 'image/jpeg' }));
            return;
        }
        if (request.url === '/feedback-captures/cap-1/screenshot') {
            response.writeHead(200, { 'content-type': 'image/jpeg' });
            response.end(Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
            return;
        }
        if (request.url === '/feedback-captures/cap-1/resolve' && request.method === 'POST') {
            response.writeHead(200, { 'content-type': 'application/json' });
            response.end(JSON.stringify({ id: 'cap-1', status: 'resolved' }));
            return;
        }
        response.writeHead(404, { 'content-type': 'application/json' });
        response.end(JSON.stringify({ error: 'not found' }));
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    return {
        hits,
        bodies,
        url: `http://127.0.0.1:${address.port}`,
        close: () => new Promise(resolve => server.close(resolve))
    };
}

test('--help prints usage, exits 0, and does not call the API', async () => {
    const api = await stub();
    try {
        const result = await run(['--help'], { UKSF_API_URL: api.url, UKSF_API_TOKEN: token });
        assert.equal(result.code, 0, `${result.stderr}\n${result.stdout}`);
        assert.match(result.stdout, /Usage: node scripts\/feedback\.mjs/);
        assert.equal(result.stdout.includes(token), false, 'help printed the token');
        assert.equal(result.stderr.includes(token), false, 'help printed the token');
        assert.deepEqual(api.hits, []);
    } finally {
        await api.close();
    }
});

test('list, show, shot and resolve talk to the API without printing the token', async () => {
    const api = await stub();
    const dir = await mkdtemp(join(tmpdir(), 'feedback-'));
    try {
    const file = join(dir, 'shot.jpg');
    const env = { UKSF_API_URL: api.url, UKSF_API_TOKEN: token };
    const list = await run(['list'], env);
    const show = await run(['show', 'cap-1'], env);
    const shot = await run(['shot', 'cap-1', file], env);
    const resolve = await run(['resolve', 'cap-1'], env);
    assert.equal(list.code, 0, list.stderr);
    assert.equal(show.code, 0, show.stderr);
    assert.equal(shot.code, 0, shot.stderr);
    assert.equal(resolve.code, 0, resolve.stderr);
    assert.match(list.stdout, /"id": "cap-1"/);
    assert.match(show.stdout, /"route": "\/home"/);
    assert.match(resolve.stdout, /"status": "resolved"/);
    assert.deepEqual([...(await readFile(file))], [0xff, 0xd8, 0xff, 0xd9]);
    const printed = `${list.stdout}${list.stderr}${show.stdout}${show.stderr}${shot.stdout}${shot.stderr}${resolve.stdout}${resolve.stderr}`;
    assert.equal(printed.includes(token), false, 'command output included the token');
    assert.deepEqual(api.hits, [
        'GET /feedback-captures',
        'GET /feedback-captures/cap-1',
        'GET /feedback-captures/cap-1/screenshot',
        'POST /feedback-captures/cap-1/resolve'
    ]);
    await rm(dir, { recursive: true });
    } finally {
        await api.close();
        await rm(dir, { recursive: true }).catch(() => undefined);
    }
});

test('resolve sends the note, and an empty body without one', async () => {
    const api = await stub();
    try {
        const env = { UKSF_API_URL: api.url, UKSF_API_TOKEN: token };
        const noted = await run(['resolve', 'cap-1', 'Fixed in the new header'], env);
        const plain = await run(['resolve', 'cap-1'], env);
        assert.equal(noted.code, 0, noted.stderr);
        assert.equal(plain.code, 0, plain.stderr);
        assert.deepEqual(api.bodies, [{ resolutionNote: 'Fixed in the new header' }, {}]);
    } finally {
        await api.close();
    }
});

test('a refused token exits 1, names the request and reason, and does not print the token', async () => {
    const api = await stub();
    const wrong = 'wrong-token-do-not-print';
    try {
        for (const [args, path] of [[['list'], 'GET /feedback-captures'], [['shot', 'cap-1', join(tmpdir(), 'never-written.jpg')], 'GET /feedback-captures/cap-1/screenshot']]) {
            const result = await run(args, { UKSF_API_URL: api.url, UKSF_API_TOKEN: wrong });
            assert.equal(result.code, 1, `${args[0]}: ${result.stdout}${result.stderr}`);
            assert.match(result.stderr.toLowerCase(), new RegExp(`^${path.toLowerCase()} failed: 401 unauthorized\\s*$`));
            assert.equal(result.stdout, '');
            assert.equal(result.stderr.includes(wrong), false, `${args[0]} printed the token`);
        }
    } finally {
        await api.close();
    }
});

test('plain http is refused except for localhost', async () => {
    for (const url of ['http://api.example.test', 'http://localhost.example.test', 'http://127.0.0.1.example.test', 'ftp://localhost', 'localhost:5500']) {
        const result = await run(['list'], { UKSF_API_URL: url, UKSF_API_TOKEN: token });
        assert.equal(result.code, 1, `${url}: ${result.stdout}${result.stderr}`);
        assert.match(result.stderr, /UKSF_API_URL must use https/, url);
        assert.equal(result.stderr.includes(token), false, `${url}: the token was printed`);
    }
    const api = await stub();
    try {
        const local = await run(['list'], { UKSF_API_URL: api.url.replace('127.0.0.1', 'localhost'), UKSF_API_TOKEN: token });
        assert.match(`${local.stdout}${local.stderr}`, /cap-1|ECONNREFUSED/);
        assert.doesNotMatch(local.stderr, /must use https/);
    } finally {
        await api.close();
    }
});
