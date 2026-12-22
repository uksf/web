import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const scripts = fileURLToPath(new URL(".", import.meta.url));
const scratch = mkdtempSync(join(tmpdir(), "surface-api-build-test-"));
after(() => rmSync(scratch, { recursive: true, force: true }));

function node(args, input = "", env = {}) {
  return new Promise((done) => {
    const child = spawn(process.execPath, args, { cwd: scripts, env: { ...process.env, NODE_TEST_CONTEXT: "", ...env } });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("close", (status) => done({ status, stdout, stderr }));
    child.stdin.end(input);
  });
}

const contention = /build-success\.cache|being used by another process/;

test("two processes build and run the reader at the same time", async () => {
  const child = `import { execFileSync } from "node:child_process";
import { buildSurfaceApi } from "./surface-api-build.mjs";
const { env, args } = buildSurfaceApi();
process.stdout.write(execFileSync("dotnet", args, { env, input: process.argv[1], encoding: "utf8" }));`;
  const input = JSON.stringify({ "GameServerEventHandler.cs": `switch (gameServerEvent.Type) { case "fixture": break; }` });
  const results = await Promise.all([1, 2].map(() => node(["--input-type=module", "-e", child, input])));
  results.forEach((result, index) => {
    assert.doesNotMatch(result.stderr, contention, `process ${index + 1}: ${result.stderr}`);
    assert.equal(result.status, 0, `process ${index + 1}: ${result.stderr}`);
    assert.match(result.stdout, /^SURFACE-API \["game:fixture"\]$/m);
  });
});

test("surface.mjs and surface-api.test.mjs run at the same time", async () => {
  const api = join(scratch, "api");
  mkdirSync(api);
  writeFileSync(join(api, "GameServerEventHandler.cs"), `switch (gameServerEvent.Type) { case "fixture": break; }`);
  const git = (...args) => execFileSync("git", ["-C", api, ...args], { stdio: "ignore" });
  git("init", "-q");
  git("add", ".");
  git("-c", "user.name=fixture", "-c", "user.email=fixture@example.invalid", "commit", "-qm", "fixture");
  const [surface, suite] = await Promise.all([node(["surface.mjs", "--api-repo", api, "--api-ref", "HEAD"]), node(["--test", "surface-api.test.mjs"])]);
  assert.doesNotMatch(surface.stderr, contention, surface.stderr);
  assert.equal(surface.status, 0, surface.stderr);
  assert.match(surface.stdout, /^game:fixture$/m);
  assert.doesNotMatch(suite.stdout + suite.stderr, contention, suite.stdout);
  assert.equal(suite.status, 0, suite.stdout + suite.stderr);
});

const buildOnly = `import { buildSurfaceApi } from "./surface-api-build.mjs";
buildSurfaceApi(process.argv[1]);`;

function privateTemp(name) {
  const temp = join(scratch, name);
  const runfiles = join(temp, ...(process.platform === "darwin" ? ["Library", "Application Support"] : []), "dotnet", "runfile");
  for (const parent of [temp, runfiles]) mkdirSync(join(parent, "surface-api-foreign"), { recursive: true });
  const build = (source, env = {}) => node(["--input-type=module", "-e", buildOnly, source], "", { TEMP: temp, TMP: temp, TMPDIR: temp, XDG_DATA_HOME: temp, ...(process.platform === "darwin" ? { HOME: temp, NUGET_PACKAGES: join(homedir(), ".nuget", "packages"), DOTNET_ROOT: process.env.DOTNET_ROOT ?? join(homedir(), ".dotnet") } : {}), ...env });
  const remaining = () => [temp, runfiles].map((parent) => readdirSync(parent).filter((entry) => entry.startsWith("surface-api-")));
  return { build, remaining, runfiles };
}

const onlyForeign = [["surface-api-foreign"], ["surface-api-foreign"]];
const good = join(scripts, "surface-api.cs");
const broken = join(scratch, "broken.cs");
writeFileSync(broken, "int x = missing;");

test("a successful build removes only its own directories", async () => {
  const { build, remaining } = privateTemp("success");
  const result = await build(good);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(remaining(), onlyForeign);
});

test("a compiler failure names the error and removes only its own directories", async () => {
  const { build, remaining } = privateTemp("compiler-failure");
  const result = await build(broken);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /surface-api\.cs exited 1: [\s\S]*error CS0103/);
  assert.deepEqual(remaining(), onlyForeign);
});

test("a build that fails beside a build that succeeds leaves neither one's directories", async () => {
  const { build, remaining } = privateTemp("simultaneous");
  const [passed, failed] = await Promise.all([build(good), build(broken)]);
  assert.equal(passed.status, 0, passed.stderr);
  assert.match(failed.stderr, /error CS0103/);
  assert.deepEqual(remaining(), onlyForeign);
});

test("a build with malformed output removes only its own directories", async () => {
  const { build, remaining, runfiles } = privateTemp("malformed-output");
  const sdk = join(scratch, "malformed-sdk");
  mkdirSync(sdk);
  if (process.platform === "win32") copyFileSync(process.execPath, join(sdk, "dotnet.exe"));
  else symlinkSync(process.execPath, join(sdk, "dotnet"));
  const built = join(scratch, "malformed-built.txt");
  const fake = join(scratch, "malformed-dotnet.cjs");
  writeFileSync(fake, `const { basename, join } = require("node:path");
const { mkdirSync, writeFileSync } = require("node:fs");
if (basename(process.argv0).startsWith("dotnet")) {
  const name = basename(process.argv.find((arg) => arg.endsWith(".cs")), ".cs") + "-0123abcd";
  mkdirSync(join(${JSON.stringify(runfiles)}, name));
  writeFileSync(${JSON.stringify(built)}, name);
  process.stdout.write("this is not JSON");
  process.exit(0);
}`);
  await build(good, { DOTNET_ROOT: sdk, NODE_OPTIONS: `--require ${JSON.stringify(fake)}` });
  assert.match(readFileSync(built, "utf8"), /^surface-api-.*0123abcd$/);
  assert.deepEqual(remaining(), onlyForeign);
});
