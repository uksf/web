import { once } from 'node:events';
import { createServer as createHttpServer } from 'node:http';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { boardApiUrl, boardRoot, entryPath, findSharedBoardServer, identityPath, originFor, portsFrom, targetPort } from './board.mjs';

const usage = `Usage: node scripts/board-server.mjs [--port <port>]

Serves the boards of this checkout on 127.0.0.1 and prints 'Board server: <url>'.
It prints the URL of a healthy shared server of this checkout and exits when one is on the port.
It always uses the API address that the tests mock, whatever VITE_API_URL says.
Otherwise it takes the first free port from the given one upwards, except ports that browsers prohibit.
When 100 ports are taken or none are left, it takes a free port that the system chooses.

  --port <port>    first port to try (default: BOARD_PORT, then 4319)
  --help           print this text

BOARD_OWNED=1      never share the server, and stop it when stdin closes. Playwright sets this.`;

const { values } = parseArgs({ options: { port: { type: 'string' }, help: { type: 'boolean' } } });

const portsThatTheSystemChooses = Array(100).fill(0);

async function bindFreePort(server, firstPort) {
    const preferredPorts = portsFrom(firstPort);
    for (const requested of [...preferredPorts, ...portsThatTheSystemChooses]) {
        try {
            server.listen(requested, '127.0.0.1');
            await once(server, 'listening');
        } catch (error) {
            if (!['EADDRINUSE', 'EACCES'].includes(error.code)) throw error;
            continue;
        }
        const { port } = server.address();
        if (portsFrom(port)[0] === port) return port;
        server.close();
        await once(server, 'close');
    }
    throw new Error(`No free port in the ${preferredPorts.length} ports from ${firstPort}, and the system offered none that browsers accept`);
}

const boardIdentity = {
    name: 'uksf:board-identity',
    configureServer({ config, middlewares }) {
        const identity = { root: boardRoot, apiUrl: config.env.VITE_API_URL ?? null, development: config.env.DEV, owned: process.env.BOARD_OWNED === '1' };
        middlewares.use(identityPath, (_request, response) => {
            response.setHeader('content-type', 'application/json');
            response.end(JSON.stringify(identity));
        });
    }
};

async function serve(firstPort) {
    let vite;
    const httpServer = createHttpServer((request, response) => {
        if (vite) return vite.middlewares(request, response);
        response.writeHead(503).end('The board server is starting');
    });
    const port = await bindFreePort(httpServer, firstPort);
    Object.assign(process.env, { NODE_ENV: 'development', VITE_API_URL: boardApiUrl });
    vite = await createServer({ root: boardRoot, plugins: [boardIdentity], server: { port, middlewareMode: true, ws: { server: httpServer }, watch: { ignored: ['**/design/**/*.html'] } } });
    await vite.transformRequest(entryPath);
    return originFor(port);
}

if (values.help) {
    console.log(usage);
} else {
    const owned = process.env.BOARD_OWNED === '1';
    if (owned) process.stdin.on('close', () => process.exit()).resume();
    const firstPort = targetPort(values.port);
    const shared = owned ? null : await findSharedBoardServer(firstPort);
    if (shared) console.log(`Reusing the board server that already runs for ${boardRoot}`);
    console.log(`Board server: ${shared ?? (await serve(firstPort))}`);
}
