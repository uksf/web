import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, delimiter, dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { assertBuiltWith, executable, fakeDotnet, harness, workspace } from "./dotnet-fixture.mjs";

const library = join(dirname(fileURLToPath(import.meta.url)), "uksf-verify-dotnet.sh");
const exported = (settings, name) => settings.match(new RegExp(`^export ${name}=(.*)$`, "m"))?.[1];

for (const [name, environment] of [
  ["an explicit DOTNET_ROOT that is now unset", (space, previous) => ({ DOTNET_ROOT: previous })],
  ["a PATH folder that is now removed", (space, previous) => ({ PATH: `${join(space.dir, "bin")}${delimiter}${previous}` })],
]) {
  for (const interrupted of [false, true]) {
    test(`up ignores ${name}, recorded by a run that ${interrupted ? "was interrupted" : "ended"}`, () => {
      const space = workspace({ onPath: ["10"] });
      const previous = join(space.dir, "previous");
      executable(join(previous, "dotnet"), fakeDotnet(["10"], space.calls));
      assertBuiltWith(space, previous, space.run("up", environment(space, previous)));
      if (interrupted) writeFileSync(join(space.verifyHome, "current"), basename(space.build()("cwd")));

      const shadowed = join(space.dir, "shadowed");
      executable(join(previous, "jq"), `#!/bin/sh\n: > '${shadowed}'\nexit 1\n`);
      rmSync(space.calls);
      assert.equal(exported(space.run("dotnet-env").stdout, "PATH").includes("previous"), false);
      assertBuiltWith(space, join(space.dir, "system"), space.run("up"));
      assert.equal(space.build()("PATH").split(delimiter).includes(previous), false);
      assert.equal(existsSync(shadowed), false);
    });
  }
}

test("dotnet-env gives a shell the active run's SDK, evaluating it twice changes nothing, and down ends it", (t) => {
  const space = workspace({ home: ["11"], downloads: ["10"] });
  space.letBuildSucceed();
  t.after(() => space.run("down"));
  const up = space.run("up");
  assert.equal(up.status, 0, up.stderr);
  const own = join(space.verifyHome, "dotnet", "net10");
  assertBuiltWith(space, own, up);
  const settings = space.run("dotnet-env").stdout;
  const shell = spawnSync("bash", ["-c", 'eval "$1"; command -v dotnet; bash "$2" dotnet-env', "_", settings, harness], {
    env: { HOME: join(space.dir, "home"), TMPDIR: join(space.dir, "tmp"), PATH: process.env.PATH, UKSF_VERIFY_HOME: space.verifyHome, UKSF_WEB_DIR: join(space.dir, "web") },
    encoding: "utf8",
  });
  const [found, ...again] = shell.stdout.trimEnd().split("\n");
  assert.equal(found, join(own, "dotnet"));
  assert.deepEqual(again, settings.trimEnd().split("\n"));
  assert.ok(exported(settings, "PATH").includes("verify/dotnet/net10"));
  assert.ok(again.length >= 8);

  const down = space.run("down");
  assert.equal(down.status, 0, down.stderr);
  assert.equal(exported(space.run("dotnet-env").stdout, "PATH").includes("verify/dotnet/net10"), false);
  assert.equal(readFileSync(join(space.build()("cwd"), "dotnet-root"), "utf8"), `${own}\n`);
});

for (const [name, path, expected] of [
  ["consecutive duplicates", "/d:/d:/bin", "/d:/bin"],
  ["three in a row and one at the end", "/bin:/d:/d:/d:/sbin:/d", "/d:/bin:/sbin"],
  ["only the folder itself", "/d:/d", "/d"],
  ["longer folder names that contain it", "/d/x:/a/d:/d", "/d:/d/x:/a/d"],
  ["no earlier entry", "/bin", "/d:/bin"],
]) {
  test(`prepend_path keeps one leading entry with ${name}`, () => {
    const run = spawnSync("/bin/bash", ["-c", 'set -Eeuo pipefail; source "$1"; PATH="$2"; prepend_path /d; printf %s "$PATH"', "_", library, path], { encoding: "utf8" });
    assert.equal(run.stdout, expected, run.stderr);
  });
}
