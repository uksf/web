import { spawnSync } from "node:child_process";
import { openSync, readdirSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { API } from "./account-session.mjs";

export const NEXT = "http://localhost:4300";

export function buildNext(evidence) {
  const next = join(process.cwd(), "next");
  const vite = join(next, "node_modules", "vite", "bin", "vite.js");
  const outDir = join(evidence, "react-build");
  const logPath = join(evidence, "react-build.log");
  const log = openSync(logPath, "w");
  const build = spawnSync(process.execPath, [vite, "build", "--mode", "development", "--outDir", outDir], {
    cwd: next,
    env: { ...process.env, NODE_ENV: "development", VITE_API_URL: API, NO_COLOR: "1" },
    stdio: ["ignore", log, log],
    timeout: 180_000,
    killSignal: "SIGKILL",
  });
  if (build.status !== 0) throw new Error(`the React build ended with ${build.error?.message ?? build.status ?? build.signal}; read ${logPath}`);
  return outDir;
}

function buildFiles(outDir) {
  const build = realpathSync(outDir);
  const unlinkedFiles = readdirSync(build, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((file) => realpathSync(file) === file);
  return new Map(unlinkedFiles.map((file) => [pathToFileURL(file).pathname.slice(pathToFileURL(build).pathname.length), file]));
}

export async function answerNextFromBuild(page, outDir) {
  const files = buildFiles(outDir);
  if (!files.has("/index.html")) throw new Error(`${outDir} holds no regular index.html`);
  await page.context().grantPermissions(["local-network-access"], { origin: NEXT });
  await page.context().route((url) => url.origin === NEXT, (route) => {
    const { pathname } = new URL(route.request().url());
    const file = files.get(pathname) ?? (route.request().isNavigationRequest() ? files.get("/index.html") : undefined);
    return route.fulfill(file ? { path: file } : { status: 404, body: `${pathname} is not in the React build` });
  });
}
