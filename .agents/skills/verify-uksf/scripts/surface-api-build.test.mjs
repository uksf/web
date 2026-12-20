import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const scripts = fileURLToPath(new URL(".", import.meta.url));
const scratch = mkdtempSync(join(tmpdir(), "surface-api-build-test-"));
after(() => rmSync(scratch, { recursive: true, force: true }));

function node(args, input = "") {
  return new Promise((done) => {
    const child = spawn(process.execPath, args, { cwd: scripts, env: { ...process.env, NODE_TEST_CONTEXT: "" } });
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
