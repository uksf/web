import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { setTimeout as pause } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { root, workspace } from "./dotnet-fixture.mjs";

const library = join(dirname(fileURLToPath(import.meta.url)), "uksf-verify-memory.sh");
const MINIMUM = 3_221_225_472;

function memoryHigh(path, value) {
  mkdirSync(path, { recursive: true });
  writeFileSync(join(path, "memory.high"), `${value}\n`);
}

async function startedWith(t, extra) {
  const space = workspace({ home: ["10"] });
  space.letBuildSucceed();
  t.after(() => space.run("down"));
  const up = space.run("up", extra);
  assert.equal(up.status, 0, up.stderr);
  const run = space.build()("cwd");
  const webLog = join(run, "web.log");
  for (const deadline = Date.now() + 20_000; !/^args=/m.test(readFileSync(webLog, "utf8")); await pause(50)) assert.ok(Date.now() < deadline, `the stub web server wrote no arguments to ${webLog}`);
  const setting = (log, name) => readFileSync(join(run, log), "utf8").match(new RegExp(`^${name}=(.*)$`, "m"))?.[1];
  return { api: (name) => setting("api.log", name), web: (name) => setting("web.log", name) };
}

function assertHeapNear(web, expectedMB) {
  const actual = Number(web("heapMB"));
  assert.ok(actual >= expectedMB && actual < expectedMB + 256, `the web server heap limit is ${actual} MB, expected ${expectedMB} MB plus V8's young generation`);
}

test("up limits the API and web server memory by default", async (t) => {
  const { api, web } = await startedWith(t, {});
  assert.equal(api("DOTNET_gcServer"), "0");
  assert.equal(api("DOTNET_GCHeapHardLimit"), "0x30000000");
  assert.equal(web("NODE_OPTIONS"), "--max-old-space-size=1024");
  assertHeapNear(web, 1024);
  assert.equal(web("args"), "serve --port 4200 --watch=false");
});

test("up keeps the caller's memory settings", async (t) => {
  const { api, web } = await startedWith(t, { DOTNET_gcServer: "1", DOTNET_GCHeapHardLimit: "0x40000000", NODE_OPTIONS: "--max-old-space-size=2048" });
  assert.equal(api("DOTNET_gcServer"), "1");
  assert.equal(api("DOTNET_GCHeapHardLimit"), "0x40000000");
  assertHeapNear(web, 2048);
});

for (const [options, heapMB] of [
  ["--no-warnings", 1024],
  ["--diagnostic-dir=./--max-old-space-size", 1024],
  ["--report-filename=ng--max-old-space-size-oom.json", 1024],
  ['--title="ng verify --max-old-space-size=768"', 1024],
  ["--max-old-space-size=512 --no-warnings", 512],
  ["--max_old_space_size=2048 --no-warnings", 2048],
]) {
  test(`up keeps NODE_OPTIONS ${options} and gives the web server a ${heapMB} MB heap`, async (t) => {
    const { web } = await startedWith(t, { NODE_OPTIONS: options });
    assert.equal(web("NODE_OPTIONS"), `--max-old-space-size=1024 ${options}`);
    assertHeapNear(web, heapMB);
  });
}

test("up refuses a memory.high below the minimum before it builds, and leaves no run or lock", () => {
  const space = workspace({ home: ["10"] });
  memoryHigh(join(space.dir, "cgroup"), 2_147_483_648);
  const up = space.run("up");
  assert.equal(up.status, 1);
  assert.match(up.stderr, /refusing: memory\.high is 2147483648 bytes \(2048 MiB\) in .*cgroup\/memory\.high, .* at least 3072 MiB.* Raise memory\.high/);
  assert.equal(existsSync(space.calls), false);
  assert.equal(existsSync(join(space.verifyHome, "runs")), false);
  assert.equal(existsSync(join(space.dir, "tmp", "uksf-verify.lock")), false);
});

for (const [name, value, status, output] of [
  ["passes without a memory.high file", undefined, 0, /no memory\.high limit applies/],
  ["passes with max", "max", 0, /no memory\.high limit applies/],
  ["passes at the minimum", MINIMUM, 0, /memory\.high is 3072 MiB/],
  ["refuses one byte below the minimum", MINIMUM - 1, 1, /refusing: memory\.high is 3221225471 bytes/],
  ["refuses a limit of 0", 0, 1, /refusing: memory\.high is 0 bytes/],
  ["refuses a value that is not a limit", "lots", 1, /holds 'lots', which is not a memory limit/],
]) {
  test(`preflight ${name}`, () => {
    const space = workspace();
    if (value !== undefined) memoryHigh(join(space.dir, "cgroup"), value);
    const result = space.run("preflight");
    assert.equal(result.status, status, result.stderr);
    assert.match(result.stdout + result.stderr, output);
  });
}

for (const [name, limits, status, output] of [
  ["the session's own group", { "system.slice/session": 1_073_741_824, "system.slice": "max" }, 1, /1024 MiB\) in .*\/system\.slice\/session\/memory\.high/],
  ["a parent that is lower than the session", { "system.slice/session": 4_294_967_296, "system.slice": 2_147_483_648 }, 1, /2048 MiB\) in .*\/system\.slice\/memory\.high/],
  ["only groups that hold the session", { "system.slice/session": "max", "system.slice/other": 1_073_741_824 }, 0, /no memory\.high limit applies/],
]) {
  test(`preflight reads ${name}`, () => {
    const dir = join(root, `cgroup of ${name}`);
    for (const [group, value] of Object.entries(limits)) memoryHigh(join(dir, group), value);
    const membership = join(dir, "membership");
    writeFileSync(membership, "0::/system.slice/session\n");
    const result = spawnSync("bash", ["-c", 'set -Eeuo pipefail; source "$1"; memory_preflight "$2" "$3"', "_", library, dir, membership], { encoding: "utf8" });
    assert.equal(result.status, status, result.stderr);
    assert.match(result.stdout + result.stderr, output);
  });
}
