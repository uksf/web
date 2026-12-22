import assert from "node:assert/strict";
import { execFile, execFileSync, spawn } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { buildSurfaceApi, stopParentLookup, trustedBuildRoot } from "./surface-api-build.mjs";
import { dotnetEnv } from "./verify-lib.mjs";

const buildRoot = trustedBuildRoot();
const fixtures = mkdtempSync(join(buildRoot, "build-test-"));
after(() => rmSync(fixtures, { recursive: true, force: true }));
const input = JSON.stringify({ "GameServerEventHandler.cs": `switch (gameServerEvent.Type) { case "fixture": break; }` });
const scripts = new URL(".", import.meta.url);
const dotnetRoot = resolve(process.env.DOTNET_ROOT || join(homedir(), ".dotnet"));
const sharedPackages = resolve(process.env.NUGET_PACKAGES || join(homedir(), ".nuget", "packages"));

function folder(name) {
  return mkdtempSync(join(fixtures, `${name}-`));
}

function testUnderUmasks(name, run) {
  for (const umask of [0o002, 0o077]) {
    test(`${name} (umask ${umask.toString(8).padStart(3, "0")})`, async () => {
      const previous = process.umask(umask);
      try {
        await run();
      } finally {
        process.umask(previous);
      }
    });
  }
}

function buildInChild(script, cwd, env, from = scripts) {
  return new Promise((done) => {
    const child = spawn(process.execPath, ["--input-type=module", "-e", `import { execFileSync } from "node:child_process";\nimport { buildSurfaceApi } from ${JSON.stringify(new URL("surface-api-build.mjs", from).href)};\n${script}`], { cwd, env: { ...process.env, ...env } });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("close", (status) => done({ status, stdout, stderr }));
    child.stdin.end(input);
  });
}

async function buildTogether(cwd, builds) {
  const script = `const { env, dll } = buildSurfaceApi();
console.log(dll);
execFileSync("dotnet", [dll], { env, stdio: "inherit" });`;
  const results = await Promise.all(builds.map(({ env }) => buildInChild(script, cwd, env)));
  const folders = results.map(({ status, stdout, stderr }) => {
    assert.equal(status, 0, stdout + stderr);
    const [dll, ids] = stdout.trim().split("\n");
    assert.equal(ids, `SURFACE-API ["game:fixture"]`);
    return dirname(dirname(dll));
  });
  assert.equal(new Set(folders).size, builds.length, folders.join("\n"));
  folders.forEach((dir, index) => {
    assert.equal(dirname(dir), builds[index].root);
    assert.equal(existsSync(dir), false, `${dir} was left behind`);
  });
}

function plantedFolder(name) {
  const parent = folder(name);
  for (const name of ["Directory.Build.props", "Directory.Build.targets", "Directory.Packages.props"]) {
    writeFileSync(join(parent, name), `<Project><Import Project="planted by ${name}" /></Project>`);
  }
  writeFileSync(join(parent, "Directory.Build.rsp"), "-planted-switch");
  writeFileSync(join(parent, "global.json"), JSON.stringify({ sdk: { version: "99.0.100", rollForward: "disable" } }));
  return parent;
}

function plantedHome(name) {
  const home = join(plantedFolder(name), "home");
  mkdirSync(home, { mode: 0o700 });
  return home;
}

test("processes that build at the same time each use and remove their own folder below planted build files, with a relative UKSF_VERIFY_HOME", async () => {
  const home = plantedHome("planted caller");
  const env = { HOME: home, UKSF_VERIFY_HOME: "relative", XDG_RUNTIME_DIR: undefined, DOTNET_ROOT: dotnetRoot, NUGET_PACKAGES: sharedPackages };
  await buildTogether(home, Array(3).fill({ env, root: join(home, ".uksf-verify") }));
  if (process.platform === "linux") assert.ok(existsSync(join(home, "relative", "xdg-runtime")));
});

function coldBuild(home, settings) {
  return {
    env: { HOME: home, UKSF_VERIFY_HOME: join(home, "verify"), DOTNET_ROOT: dotnetRoot, NUGET_PACKAGES: undefined, NUGET_FALLBACK_PACKAGES: undefined, NUGET_HTTP_CACHE_PATH: undefined, NUGET_SCRATCH: undefined, XDG_DATA_HOME: undefined, XDG_RUNTIME_DIR: undefined, DOTNET_CLI_HOME: undefined, ...settings },
    root: join(home, ".uksf-verify"),
  };
}

test("processes that restore at the same time leave an empty default package cache alone", async () => {
  const home = folder("default cache");
  await buildTogether(home, Array(3).fill(coldBuild(home)));
  assert.equal(existsSync(join(home, ".nuget", "packages")), false);
});

test("processes with different homes leave one explicit empty package cache and lock folder alone", async () => {
  const shared = folder("shared nuget");
  const nuget = { NUGET_PACKAGES: join(shared, "packages"), NUGET_HTTP_CACHE_PATH: join(shared, "http") };
  mkdirSync(nuget.NUGET_PACKAGES);
  const settings = [nuget, nuget, { ...nuget, NUGET_SCRATCH: join(shared, "scratch") }];
  await buildTogether(fixtures, settings.map((setting) => coldBuild(folder("cold home"), setting)));
  assert.deepEqual(readdirSync(shared), ["packages"]);
  assert.deepEqual(readdirSync(nuget.NUGET_PACKAGES), []);
});

test("reader builds below planted build files run beside an ordinary restore into the same empty default cache, then reuse its packages", async () => {
  const home = plantedHome("reader and restore");
  const project = join(home, "project");
  mkdirSync(project);
  stopParentLookup(project);
  const reader = coldBuild(home, { TMPDIR: folder("shared temp") });
  copyFileSync(new URL("surface-api.cs", scripts), join(project, "surface-api.cs"));
  const restore = promisify(execFile)("dotnet", ["restore", "--disable-build-servers", "surface-api.cs"], { cwd: project, env: dotnetEnv({ ...process.env, ...reader.env, PATH: `${dotnetRoot}:${process.env.PATH}` }) });
  const failures = (await Promise.allSettled([restore, buildTogether(home, [reader, reader])])).filter(({ reason }) => reason).map(({ reason }) => `${reason.stdout ?? ""}${reason.message}`);
  assert.deepEqual(failures, []);
  assert.ok(existsSync(join(home, ".nuget", "packages", "microsoft.codeanalysis.csharp")));
  const reuse = await buildInChild(`import { existsSync, readdirSync } from "node:fs";
const { NUGET_PACKAGES } = buildSurfaceApi().env;
console.log(JSON.stringify(existsSync(NUGET_PACKAGES) ? readdirSync(NUGET_PACKAGES) : []));`, home, reader.env);
  assert.equal(reuse.status, 0, reuse.stderr);
  assert.deepEqual(JSON.parse(reuse.stdout), []);
});

testUnderUmasks("build files and global.json above the build folder do not reach the build", () => {
  const { env, dll } = buildSurfaceApi(plantedFolder("planted"));
  assert.equal(execFileSync("dotnet", [dll], { env, input, encoding: "utf8" }).trim(), `SURFACE-API ["game:fixture"]`);
});

test("build files and global.json above the checkout do not reach the build", async () => {
  const checkout = join(plantedFolder("planted checkout"), "scripts");
  mkdirSync(checkout);
  for (const name of ["surface-api.cs", "surface-api-build.mjs", "verify-lib.mjs"]) copyFileSync(new URL(name, scripts), join(checkout, name));
  const script = `const { env, dll } = buildSurfaceApi();
execFileSync("dotnet", [dll], { env, stdio: "inherit" });`;
  const { status, stdout, stderr } = await buildInChild(script, checkout, {}, pathToFileURL(`${checkout}/`));
  assert.equal(status, 0, stdout + stderr);
  assert.equal(stdout.trim(), `SURFACE-API ["game:fixture"]`);
});

const temporary = mkdtempSync(join(tmpdir(), "surface-api-root-test-"));
after(() => rmSync(temporary, { recursive: true, force: true }));

function sharedFolder(path) {
  mkdirSync(path);
  chmodSync(path, 0o777);
  return path;
}

for (const [name, reason, prepare] of [
  ["a home in the temp folder", /is a temporary folder/, () => ({ env: { HOME: temporary, UKSF_VERIFY_HOME: "relative" }, unsafe: temporary })],
  ["a build root in the temp folder", /is a temporary folder/, () => ({ root: join(temporary, "root"), unsafe: temporary })],
  ["a .uksf-verify that links to the temp folder", /is a temporary folder/, (home) => {
    symlinkSync(temporary, join(home, ".uksf-verify"));
    return { env: { HOME: home }, unsafe: temporary };
  }],
  ["a .uksf-verify that other users can write to", /is writable by other users \(mode 777\)/, (home) => ({ env: { HOME: home }, unsafe: sharedFolder(join(home, ".uksf-verify")) })],
  ["a build root under a folder that other users can write to", /is writable by other users \(mode 777\)/, (home) => {
    const unsafe = sharedFolder(join(home, "shared"));
    return { root: join(unsafe, "root"), unsafe };
  }],
]) {
  testUnderUmasks(`${name} is refused before dotnet runs`, async () => {
    const home = folder(name);
    const sdk = folder(`${name} sdk`);
    const marker = join(sdk, "called");
    writeFileSync(join(sdk, "dotnet"), `#!/bin/sh\n: > '${marker}'\nexit 7\n`, { mode: 0o755 });
    const { root, env, unsafe } = prepare(home);
    const { status, stderr } = await buildInChild(`buildSurfaceApi(${JSON.stringify(root)});`, home, { ...env, DOTNET_ROOT: sdk });
    assert.equal(status, 1, stderr);
    assert.match(stderr, reason);
    assert.equal(existsSync(marker), false, "dotnet was called");
    assert.deepEqual(readdirSync(unsafe), []);
  });
}

testUnderUmasks("a failed build removes its own folder and nothing beside it", async () => {
  const sdk = folder("failing-sdk");
  writeFileSync(join(sdk, "dotnet"), "#!/bin/sh\necho broken build >&2\nexit 7\n", { mode: 0o755 });
  const root = folder("failed");
  mkdirSync(join(root, "surface-api-kept"));
  const { status, stderr } = await buildInChild(`buildSurfaceApi(${JSON.stringify(root)});`, root, { DOTNET_ROOT: sdk });
  assert.equal(status, 1, stderr);
  assert.match(stderr, /exited 7: broken build/);
  assert.deepEqual(readdirSync(root).filter((name) => name.startsWith("surface-api-")), ["surface-api-kept"]);
});
