import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { boardRoot } from './board.mjs';

export function start(t, args, env = {}, cwd = boardRoot) {
    const child = spawn(process.execPath, args, { cwd, env: { ...process.env, NO_COLOR: '1', ...env }, stdio: 'pipe' });
    t.after(() => child.kill('SIGKILL'));
    let output = '';
    const waiting = new Set();
    const exited = once(child, 'close').then(([code]) => code);
    for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => { output += chunk; waiting.forEach(check => check()); });
    const match = pattern => new Promise((resolve, reject) => {
        const check = () => { const found = pattern.exec(output); if (found) { waiting.delete(check); resolve(found[1]); } };
        waiting.add(check);
        child.once('close', () => reject(new Error(`exited before ${pattern}: ${output}`)));
        check();
    });
    return { child, exited, match, output: () => output };
}

export function launch(t, port, env, cwd) {
    const server = start(t, ['scripts/board-server.mjs', '--port', String(port)], env, cwd);
    return { ...server, origin: server.match(/Board server: (\S+)\n/) };
}

export async function occupy(t, port, handler) {
    const server = createServer(handler);
    server.listen(port, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => { server.closeAllConnections(); server.close(); });
}

async function hold(port, host) {
    const server = createServer().unref();
    try {
        server.listen(port, host);
        await once(server, 'listening');
        return server;
    } catch (error) {
        if (error.code === 'EADDRINUSE') return null;
        throw error;
    }
}

async function isFree(port) {
    for (const host of ['127.0.0.1', undefined]) {
        const server = await hold(port, host);
        if (!server) return false;
        server.close();
        await once(server, 'close');
    }
    return true;
}

export async function reservePortBlock() {
    for (let base = 12000; base < 32000; base += 100) {
        const reservation = await hold(base + 99, '127.0.0.1');
        if (!reservation) continue;
        let free = 0;
        while (free < 99 && await isFree(base + free)) free++;
        if (free === 99) return { base, release: () => new Promise(resolve => reservation.close(resolve)) };
        reservation.close();
    }
    throw new Error('No block of 100 free ports from 12000 to 31999');
}
