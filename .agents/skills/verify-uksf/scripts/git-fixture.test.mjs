import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fixtureGit, gitRepository } from "./git-fixture.mjs";

const root = realpathSync(mkdtempSync(join(tmpdir(), "git-fixture-test-")));
after(() => rmSync(root, { recursive: true, force: true }));

function withEnvironment(settings, run) {
  const before = Object.fromEntries(Object.keys(settings).map((name) => [name, process.env[name]]));
  Object.assign(process.env, settings);
  try {
    run();
  } finally {
    for (const [name, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
}

function sentinelRepository(name) {
  const path = join(root, name, "sentinel");
  gitRepository(path, { "kept.txt": "committed" });
  writeFileSync(join(path, "kept.txt"), "staged");
  fixtureGit(path, "add", "kept.txt");
  writeFileSync(join(path, "untracked.txt"), "untracked");
  const state = () => ({
    index: readFileSync(join(path, ".git", "index"), "hex"),
    config: readFileSync(join(path, ".git", "config"), "utf8"),
    refs: fixtureGit(path, "for-each-ref"),
    objects: fixtureGit(path, "count-objects", "-v"),
  });
  return { path, state };
}

function assertFixtureCommitted(path) {
  assert.equal(fixtureGit(path, "rev-parse", "--absolute-git-dir").trim(), join(path, ".git"));
  assert.equal(fixtureGit(path, "ls-tree", "-r", "--name-only", "HEAD"), "fixture.txt\n");
  assert.equal(fixtureGit(path, "status", "--porcelain"), "");
  assert.doesNotMatch(fixtureGit(path, "cat-file", "commit", "HEAD"), /gpgsig/);
}

for (const [name, overrides] of [
  ["GIT_INDEX_FILE", (path) => ({ GIT_INDEX_FILE: join(path, ".git", "index") })],
  ["GIT_DIR and GIT_WORK_TREE", (path) => ({ GIT_DIR: join(path, ".git"), GIT_WORK_TREE: path })],
]) {
  test(`an inherited ${name} leaves the other repository and its index unchanged`, () => {
    const sentinel = sentinelRepository(name);
    const before = sentinel.state();
    const fixture = join(root, name, "fixture");
    withEnvironment(overrides(sentinel.path), () => gitRepository(fixture, { "fixture.txt": "fixture" }));
    assert.deepEqual(sentinel.state(), before);
    assertFixtureCommitted(fixture);
  });
}

for (const source of ["global config", "GIT_CONFIG_COUNT"]) {
  test(`commit signing from the host's ${source} never runs`, () => {
    const home = join(root, source);
    const marker = join(home, "signed");
    const signer = join(home, "signer");
    mkdirSync(home);
    writeFileSync(signer, `#!/bin/sh\n: > '${marker}'\nexit 1\n`, { mode: 0o755 });
    writeFileSync(join(home, "gitconfig"), `[commit]\n\tgpgsign = true\n[gpg]\n\tprogram = "${signer}"\n`);
    const settings = source === "global config"
      ? { GIT_CONFIG_GLOBAL: join(home, "gitconfig") }
      : { GIT_CONFIG_COUNT: "2", GIT_CONFIG_KEY_0: "commit.gpgsign", GIT_CONFIG_VALUE_0: "true", GIT_CONFIG_KEY_1: "gpg.program", GIT_CONFIG_VALUE_1: signer };
    const fixture = join(home, "fixture");
    withEnvironment(settings, () => gitRepository(fixture, { "fixture.txt": "fixture" }));
    assert.equal(existsSync(marker), false);
    assertFixtureCommitted(fixture);
  });
}
