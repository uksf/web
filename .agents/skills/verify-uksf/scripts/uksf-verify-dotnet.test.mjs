import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { assertBuiltWith, executable, fakeDotnet, forwardCommands, root, workspace } from "./dotnet-fixture.mjs";

test("up builds with a matching installed SDK, a run-local pin, and writable state under UKSF_VERIFY_HOME", () => {
  const space = workspace({ home: ["10", "11"] });
  assertBuiltWith(space, join(space.dir, "home", ".dotnet"), space.run("up"));
  const seen = space.build();
  assert.equal(space.installed(), false);
  assert.deepEqual(space.pinned(), { sdk: { version: "10.0.100", rollForward: "latestFeature" } });
  assert.equal(dirname(seen("cwd")), join(space.verifyHome, "runs"));
  assert.equal(seen("DOTNET_CLI_HOME"), join(space.verifyHome, "dotnet-home"));
  assert.equal(seen("NUGET_PACKAGES"), join(space.verifyHome, "nuget-packages"));
  assert.equal(seen("NUGET_FALLBACK_PACKAGES"), join(space.dir, "home", ".nuget", "packages"));
  assert.equal(seen("DOTNET_SKIP_FIRST_TIME_EXPERIENCE"), "1");
  assert.equal(seen("DOTNET_NOLOGO"), "1");
});

test("up uses a matching dotnet on PATH when ~/.dotnet holds only another major", () => {
  const space = workspace({ home: ["11"], onPath: ["10"] });
  assertBuiltWith(space, join(space.dir, "system"), space.run("up"));
  assert.equal(space.installed(), false);
});

for (const [name, home] of [["no dotnet is installed", []], ["only .NET 11 is installed", ["11"]]]) {
  test(`up installs the target's SDK major when ${name}, then reuses it`, () => {
    const space = workspace({ home, downloads: ["10"] });
    const own = join(space.verifyHome, "dotnet", "net10");
    assertBuiltWith(space, own, space.run("up"));
    const partial = join(space.build()("cwd"), "dotnet-partial");
    assert.equal(readFileSync(`${space.calls}.install`, "utf8"), `--channel 10.0 --install-dir ${partial} --no-path\n`);
    assert.equal(existsSync(partial), false);
    rmSync(`${space.calls}.install`);
    rmSync(space.calls);
    assertBuiltWith(space, own, space.run("up"));
    assert.equal(space.installed(), false);
  });
}

test("up follows the project file to another major", () => {
  const space = workspace({ target: "net11.0", home: ["10"], downloads: ["11"] });
  assertBuiltWith(space, join(space.verifyHome, "dotnet", "net11"), space.run("up"));
  assert.match(readFileSync(`${space.calls}.install`, "utf8"), /^--channel 11\.0 /);
});

test("up uses an explicit DOTNET_ROOT before any other SDK", () => {
  const space = workspace({ home: ["10"] });
  const explicit = join(space.dir, "explicit");
  executable(join(explicit, "dotnet"), fakeDotnet(["10"], space.calls));
  assertBuiltWith(space, explicit, space.run("up", { DOTNET_ROOT: explicit }));
});

test("up refuses an explicit DOTNET_ROOT without the major and installs nothing", () => {
  const space = workspace({ home: ["10"], downloads: ["10"] });
  const explicit = join(space.dir, "explicit");
  executable(join(explicit, "dotnet"), fakeDotnet(["11"], space.calls));
  const result = space.run("up", { DOTNET_ROOT: explicit });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /no \.NET 10 SDK under DOTNET_ROOT=.*explicit.*unset DOTNET_ROOT/);
  assert.equal(space.installed(), false);
  assert.equal(existsSync(space.calls), false);
});

for (const [name, downloads, reason] of [["the install fails", [], /stub channel has no SDK/], ["the installed SDK has another major", ["11"], /installing one into .* failed/]]) {
  test(`up refuses before the build when ${name}, leaves no SDK folder, and releases the lock`, () => {
    const space = workspace({ downloads });
    const result = space.run("up");
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /no installed \.NET 10 SDK/);
    assert.match(result.stderr, reason);
    assert.equal(existsSync(space.calls), false);
    assert.deepEqual(readdirSync(space.verifyHome).filter((entry) => entry === "dotnet"), []);
    assert.equal(existsSync(join(space.dir, "tmp", "uksf-verify.lock")), false);
  });
}

for (const [name, hostDotnet] of [["holds dotnet beside the other commands", true], ["has no dotnet", false]]) {
  test(`the fixtures keep every command and hide the host SDK when a shared system directory ${name}`, () => {
    const shared = join(root, `shared system ${hostDotnet}`);
    forwardCommands(shared, process.env.PATH);
    if (hostDotnet) executable(join(shared, "dotnet"), "#!/bin/sh\nexit 0\n");
    const space = workspace({ downloads: ["10"], hostPath: shared });
    assertBuiltWith(space, join(space.verifyHome, "dotnet", "net10"), space.run("up"));
  });
}

test("up stops before SDK selection when the pin cannot be written, with both majors installed", () => {
  const space = workspace({ home: ["10", "11"], downloads: ["10"] });
  const git = join(space.dir, "bin", "git");
  const forward = readFileSync(git, "utf8").split("\n")[1];
  executable(git, `#!/bin/bash\nfor run in "$UKSF_VERIFY_HOME"/runs/*/; do mkdir -p "$run/global.json"; done\n${forward}\n`);
  const result = space.run("up");
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /could not write the \.NET 10 SDK pin/);
  assert.equal(space.installed(), false);
  assert.equal(existsSync(space.calls), false);
  for (const id of readdirSync(join(space.verifyHome, "runs"))) assert.equal(existsSync(join(space.verifyHome, "runs", id, "dotnet-root")), false);
});

for (const [name, downloads] of [["a failed", []], ["a successful", ["10"]]]) {
  test(`${name} install keeps SDK and staging directories that up did not create`, () => {
    const space = workspace({ downloads });
    const kept = ["dotnet/sdk/note", "dotnet/net11/note", "dotnet.partial/note"].map((path) => join(space.verifyHome, path));
    for (const path of kept) {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, "mine");
    }
    executable(join(space.verifyHome, "dotnet", "dotnet"), fakeDotnet(["11"], space.calls));
    const result = space.run("up");
    assert.equal(space.installed(), true);
    if (downloads.length) assertBuiltWith(space, join(space.verifyHome, "dotnet", "net10"), result);
    for (const path of kept) assert.equal(readFileSync(path, "utf8"), "mine");
    assert.equal(readFileSync(join(space.verifyHome, "dotnet", "dotnet"), "utf8"), fakeDotnet(["11"], space.calls));
  });
}

test("up refuses to replace a target directory that has no working SDK", () => {
  const space = workspace({ downloads: ["10"] });
  const note = join(space.verifyHome, "dotnet", "net10", "note");
  mkdirSync(dirname(note), { recursive: true });
  writeFileSync(note, "mine");
  const result = space.run("up");
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /net10 exists but has no working \.NET 10 SDK; move it away/);
  assert.equal(space.installed(), false);
  assert.equal(readFileSync(note, "utf8"), "mine");
});
