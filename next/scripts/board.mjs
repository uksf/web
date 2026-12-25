import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const boardRoot = realpathSync(fileURLToPath(new URL('..', import.meta.url)));
export const identityPath = '/__board-server';
export const entryPath = '/src/main.tsx';
export const boardApiUrl = 'http://localhost:5500';
const portsToTry = 100;
const portsThatBrowsersProhibit = new Set([
    1, 7, 9, 11, 13, 15, 17, 19, 20, 21, 22, 23, 25, 37, 42, 43, 53, 69, 77, 79, 87, 95, 101, 102, 103, 104, 109, 110, 111, 113, 115, 117, 119, 123, 135, 137, 139, 143, 161, 179, 389, 427, 465, 512, 513, 514,
    515, 526, 530, 531, 532, 540, 548, 554, 556, 563, 587, 601, 636, 989, 990, 993, 995, 1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669, 6679, 6697, 10080
]);

export function targetPort(value = process.env.BOARD_PORT ?? '4319') {
    const port = Number(value);
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error(`The board port must be a whole number from 1 to 65535, but it is '${value}'`);
    return port;
}

export function portsFrom(firstPort) {
    const ports = [];
    for (let port = firstPort; port <= 65535 && ports.length < portsToTry; port++) if (!portsThatBrowsersProhibit.has(port)) ports.push(port);
    return ports;
}

export const originFor = port => new URL(`http://127.0.0.1:${port}`).origin;
export const portOf = url => Number(new URL(url).port || 80);
export const cacheDirFor = port => `node_modules/.vite/port-${port}`;

async function isModule(source) {
    const { parseAst } = await import('vite');
    try {
        return parseAst(source).body.length > 0;
    } catch {
        return false;
    }
}

async function findProblem(origin, reply, signal) {
    if (!reply.ok || !reply.headers.get('content-type')?.includes('application/json')) return { problem: `${identityPath} answered ${reply.status} without a board identity` };
    const { root, apiUrl, development, owned } = await reply.json();
    if (root !== boardRoot) return { problem: `it serves ${root}, not ${boardRoot}` };
    if (apiUrl !== boardApiUrl) return { problem: `its API address is ${apiUrl ?? 'unset'}, not ${boardApiUrl}` };
    if (development !== true) return { problem: 'it does not serve the development-only board routes' };
    const entry = await fetch(`${origin}${entryPath}`, { signal, redirect: 'manual' });
    const servesModule = entry.status === 200 && entry.headers.get('content-type')?.includes('javascript') && (await isModule(await entry.text()));
    if (!servesModule) return { problem: `${entryPath} answered ${entry.status} without a complete JavaScript module` };
    return { problem: null, owned };
}

export async function inspectBoardServer(origin) {
    const signal = AbortSignal.timeout(5000);
    try {
        const reply = await fetch(`${origin}${identityPath}`, { signal, redirect: 'manual' });
        return { listening: true, ...(await findProblem(origin, reply, signal)) };
    } catch (error) {
        return { listening: error.cause?.code !== 'ECONNREFUSED', problem: error.cause?.message || error.message };
    }
}

export async function findSharedBoardServer(firstPort) {
    for (const port of portsFrom(firstPort)) {
        const { listening, problem, owned } = await inspectBoardServer(originFor(port));
        if (!listening) return null;
        if (!problem && !owned) return originFor(port);
    }
    return null;
}

export async function existingBoardOrigin(boardUrl = process.env.BOARD_URL) {
    if (!boardUrl) return findSharedBoardServer(targetPort());
    const { protocol, hostname } = new URL(boardUrl);
    if (protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(hostname)) throw new Error(`BOARD_URL must be an http URL on 127.0.0.1 or localhost, but it is '${boardUrl}'`);
    const origin = originFor(portOf(boardUrl));
    const { problem } = await inspectBoardServer(origin);
    if (problem) throw new Error(`BOARD_URL names ${origin}, which cannot run this suite: ${problem}. Start a server with 'bun run board', or unset BOARD_URL so that Playwright starts its own.`);
    return origin;
}
