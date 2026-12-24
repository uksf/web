import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { networkInterfaces, tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { after, before, test } from "node:test";
import { NEXT, answerNextFromBuild } from "./next-site.mjs";

const RUN = "v20260101000000-0123456789abcdef";
const EMAIL = `verify+${RUN}@uksf-verify.invalid`;
const STOP = "the test stops after the React sign-in";
const root = realpathSync(mkdtempSync(join(tmpdir(), "next-site-test-")));
const loopbacks = ["127.0.0.1", ...(Object.values(networkInterfaces()).flat().some(({ address }) => address === "::1") ? ["::1"] : [])];

const signInPage = (site) => `<!doctype html><title>${site}</title><script>
  if (location.pathname === "/login") document.write('<input type="email"><input type="password"><button>Sign in</button>');
  else document.write("<p>The week ahead</p>");
  document.querySelector("button")?.addEventListener("click", async () => {
    const [email, password] = [...document.querySelectorAll("input")].map((input) => input.value);
    await fetch("http://localhost:5500/react-sign-in", { method: "POST", body: JSON.stringify({ site: document.title, email, password }) });
    location.href = "/home";
  });
  if (location.pathname === "/home") fetch("http://localhost:5500/feedback-captures/allowed");
  if (location.pathname === "/admin/lifecycle") fetch("http://localhost:5500/gameservers/lifecycle");
</script>`;

const ANGULAR_PAGE = `<!doctype html><script>
  if (location.pathname === "/login") document.write('<app-login><input type="email"><input type="password"><app-button><button>Sign in</button></app-button></app-login>');
  document.querySelector("button")?.addEventListener("click", () => {
    localStorage.setItem("access_token", "token");
    location.href = "/home";
  });
</script>`;

const FAKE_VITE = `
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
const [command, ...rest] = process.argv.slice(2);
if (command !== "build") throw new Error("the driver ran vite " + command);
const outDir = rest[rest.indexOf("--outDir") + 1];
mkdirSync(outDir, { recursive: true });
writeFileSync(outDir + "/index.html", ${JSON.stringify(signInPage("own build"))});
writeFileSync("building", "");
const deadline = Date.now() + 60_000;
while (!existsSync("finish-build") && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 20));
writeFileSync("build-ended", "");
`;

const FAKE_DOTNET = `#!/bin/sh
case "$*" in
  *verify-data.cs*" account "*) echo '{"found":true,"id":"0123456789abcdef01234567"}' ;;
  *verify-data.cs*" funnel "*) echo '{"events":[]}' ;;
  *) echo '{"apiPort":47998,"serverName":"none"}' ;;
esac
`;

const servers = [];
const reactSignIns = [];
let betweenBuildAndSignIn = async () => {};

async function listen(port, host, handler) {
  const server = createServer(handler);
  server.listen(port, host);
  await once(server, "listening");
  servers.push(server);
  return server;
}

async function appears(path, limitMs) {
  const deadline = Date.now() + limitMs;
  while (!existsSync(path) && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 20));
  return existsSync(path);
}

async function close(server) {
  server.closeAllConnections();
  server.close();
  await once(server, "close");
}

before(async () => {
  for (const host of loopbacks) {
    await listen(4200, host, (_, response) => response.setHeader("Content-Type", "text/html").end(ANGULAR_PAGE));
    await listen(5500, host, async (request, response) => {
      response.setHeader("Access-Control-Allow-Origin", "*");
      let body = "";
      for await (const chunk of request) body += chunk;
      if (request.url === "/accounts/name") await betweenBuildAndSignIn().catch(() => { response.statusCode = 500; });
      if (request.url === "/react-sign-in") reactSignIns.push(JSON.parse(body));
      if (request.url === "/feedback-captures/allowed") return response.end(JSON.stringify({ allowed: false }));
      return response.end(request.url === "/gameservers/lifecycle" ? STOP : "{}");
    });
  }
});
after(async () => {
  await Promise.all(servers.map(close));
  rmSync(root, { recursive: true, force: true });
});

function put(path, text, mode = 0o644) {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, text);
  chmodSync(path, mode);
}

function workspace() {
  const cwd = mkdtempSync(join(root, "drive-"));
  const runDir = join(cwd, "runs", RUN);
  const scripts = join(cwd, "scripts");
  mkdirSync(join(runDir, "drivers"), { recursive: true });
  mkdirSync(join(runDir, "evidence"));
  put(join(cwd, "package.json"), "{}");
  symlinkSync(join(process.cwd(), "node_modules"), join(cwd, "node_modules"));
  put(join(cwd, "next", "node_modules", "vite", "package.json"), '{"type":"module"}');
  put(join(cwd, "next", "node_modules", "vite", "bin", "vite.js"), FAKE_VITE);
  put(join(scripts, "uksf-verify.sh"), `#!/bin/sh\n[ "$1" = dir ] && echo '${runDir}'\nexit 0\n`, 0o755);
  put(join(cwd, "bin", "dotnet"), FAKE_DOTNET, 0o755);
  return { cwd, runDir, scripts };
}

const foreignReplies = {
  "a copy of the sign-in page": (response) => response.end(signInPage("foreign site")),
  "a 503 that carries the sign-in page": (response) => response.writeHead(503, { "Content-Type": "text/html" }).end(signInPage("foreign site")),
  "a redirect": (response) => response.writeHead(302, { Location: "http://localhost:4200/login" }).end(),
};

async function drive(driver, { arrives, hosts = loopbacks, reply, space = workspace() } = {}) {
  const { cwd, runDir, scripts } = space;
  const foreignRequests = [];
  const foreign = [];
  let taking;
  const bindAll = async () => {
    for (const host of hosts) foreign.push(await listen(4300, host, (request, response) => {
      foreignRequests.push(`${request.method} ${request.url}`);
      response.setHeader("Content-Type", "text/html");
      reply(response);
    }));
  };
  const takePort = () => (taking ??= bindAll());
  betweenBuildAndSignIn = arrives === "before the sign-in" ? takePort : async () => {};
  reactSignIns.length = 0;
  const child = spawn(process.execPath, [join(import.meta.dirname, `drive-${driver}.mjs`), runDir, RUN, scripts], {
    cwd,
    env: { ...process.env, PATH: `${join(cwd, "bin")}${delimiter}${process.env.PATH}` },
    stdio: ["ignore", "ignore", "pipe"],
  });
  let stderr = "";
  child.stderr.on("data", (chunk) => { stderr += chunk; });
  const ended = once(child, "close");
  try {
    while (!existsSync(join(cwd, "next", "building"))) {
      assert.equal(child.exitCode, null, `the driver ended before the build: ${stderr}`);
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    if (arrives === "during the build") await takePort();
    writeFileSync(join(cwd, "next", "finish-build"), "");
    await ended;
    await taking;
    const result = JSON.parse(readFileSync(join(runDir, "evidence", driver, "result.json"), "utf8"));
    return { result, foreignRequests, foreignListeners: foreign.length, signIns: [...reactSignIns] };
  } finally {
    child.kill("SIGKILL");
    writeFileSync(join(cwd, "next", "finish-build"), "");
    for (const server of foreign) {
      servers.splice(servers.indexOf(server), 1);
      await close(server);
    }
  }
}

const ownSignIn = [{ site: "own build", email: EMAIL, password: `Verify-${RUN}-pw` }];

function assertReachedItsEnd(driver, result) {
  if (driver === "feedback") assert.equal(result.pass, true, result.error);
  else assert.match(result.error, new RegExp(STOP.slice(0, 10)));
}

for (const driver of ["feedback", "lifecycle"]) {
  test(`drive-${driver} signs in to its own build with nothing on port 4300, and leaves the port free`, { timeout: 90_000 }, async () => {
    const { result, signIns } = await drive(driver);
    assertReachedItsEnd(driver, result);
    assert.deepEqual(signIns, ownSignIn);
    for (const host of loopbacks) {
      const server = await listen(4300, host, () => {});
      servers.splice(servers.indexOf(server), 1);
      await close(server);
    }
  });

  const cases = [
    ...["during the build", "before the sign-in"].flatMap((arrives) => Object.keys(foreignReplies).map((name) => ({ arrives, name, hosts: loopbacks }))),
    ...loopbacks.map((host) => ({ arrives: "during the build", name: "a copy of the sign-in page", hosts: [host] })),
  ];
  for (const { arrives, name, hosts } of cases) {
    test(`drive-${driver} sends nothing to another site on ${hosts.join(" and ")} that takes port 4300 ${arrives} and answers ${name}`, { timeout: 90_000 }, async () => {
      const { result, foreignRequests, foreignListeners, signIns } = await drive(driver, { arrives, hosts, reply: foreignReplies[name] });
      assert.equal(foreignListeners, hosts.length);
      assert.deepEqual(foreignRequests, []);
      assertReachedItsEnd(driver, result);
      assert.deepEqual(signIns, ownSignIn);
    });
  }
}

for (const arrives of ["during the build", "before the sign-in"]) {
  test(`a port that cannot be taken ${arrives} fails the drive and leaves no build waiting`, { timeout: 90_000 }, async () => {
    const holder = await listen(4300, loopbacks.at(-1), (_, response) => response.end());
    const space = workspace();
    try {
      await assert.rejects(drive("feedback", { arrives, space, reply: foreignReplies["a redirect"] }), { code: "EADDRINUSE" });
      assert.equal(await appears(join(space.cwd, "next", "build-ended"), 5_000), true, "the stub build still waits after the drive failed");
    } finally {
      servers.splice(servers.indexOf(holder), 1);
      await close(holder);
    }
  });
}

const SENTINEL = "outside the build";
const INDEX = "<!doctype html><title>app</title>";

function builtSite() {
  const folder = mkdtempSync(join(root, "build-"));
  const outDir = join(folder, "react-build");
  put(join(folder, "outside", "sentinel.txt"), SENTINEL);
  put(join(outDir, "index.html"), INDEX);
  put(join(outDir, "assets", "app name.js"), "own asset");
  symlinkSync(join(folder, "outside", "sentinel.txt"), join(outDir, "assets", "linked.txt"));
  symlinkSync(join(folder, "outside"), join(outDir, "linked"));
  return outDir;
}

test("the React origin answers only with regular files of the build", { timeout: 60_000 }, async (t) => {
  const { chromium } = createRequire(join(process.cwd(), "package.json"))("playwright");
  const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROME_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROME_PATH } : {});
  const networkRequests = [];
  const network = [];
  try {
    for (const host of loopbacks) network.push(await listen(4300, host, (request, response) => { networkRequests.push(request.url); response.end(SENTINEL); }));
    const page = await browser.newPage();
    await answerNextFromBuild(page, builtSite());
    const navigate = async (path) => {
      const response = await page.goto(NEXT + path);
      return { status: response.status(), body: await response.text() };
    };
    const asset = async (path) => {
      await page.goto(`${NEXT}/`);
      return page.evaluate(async (url) => {
        const response = await fetch(url);
        return { status: response.status, body: await response.text() };
      }, NEXT + path);
    };

    const outside = {
      "encoded traversal": ["/..%2foutside%2fsentinel.txt", "/assets/..%2F..%2Foutside%2Fsentinel.txt", "/%2e%2e%2foutside/sentinel.txt"],
      "an outward symlink": ["/assets/linked.txt", "/linked/sentinel.txt"],
      "a malformed escape": ["/%E0%A4%A"],
    };
    for (const [name, paths] of Object.entries(outside)) for (const path of paths) {
      await t.test(`${name}, ${path}, opens the app and is no asset`, async () => {
        assert.deepEqual(await navigate(path), { status: 200, body: INDEX });
        assert.deepEqual(await asset(path), { status: 404, body: `${path} is not in the React build` });
      });
    }
    await t.test("build assets and app pages still work", async () => {
      assert.deepEqual(await asset("/assets/app%20name.js?v=1"), { status: 200, body: "own asset" });
      assert.deepEqual(await navigate("/admin/lifecycle"), { status: 200, body: INDEX });
    });
    await t.test("no request reached the network", () => assert.deepEqual(networkRequests, []));
  } finally {
    await browser.close();
    for (const server of network) {
      servers.splice(servers.indexOf(server), 1);
      await close(server);
    }
  }
});

test("a build whose index.html is an outward symlink is refused before any page opens", async () => {
  const outDir = builtSite();
  rmSync(join(outDir, "index.html"));
  symlinkSync(join(outDir, "..", "outside", "sentinel.txt"), join(outDir, "index.html"));
  await assert.rejects(answerNextFromBuild(undefined, outDir), /holds no regular index\.html/);
});
