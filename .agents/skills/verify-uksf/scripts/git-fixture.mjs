import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export function fixtureGit(path, ...args) {
  const env = { PATH: process.env.PATH, HOME: path, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null" };
  return execFileSync("git", ["-C", path, ...args], { env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

export function gitRepository(path, files) {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(path, name)), { recursive: true });
    writeFileSync(join(path, name), text);
  }
  fixtureGit(path, "init");
  for (const [key, value] of [["user.name", "t"], ["user.email", "t@example.invalid"], ["commit.gpgSign", "false"], ["core.hooksPath", "/dev/null"]]) fixtureGit(path, "config", key, value);
  fixtureGit(path, "add", "-A");
  fixtureGit(path, "commit", "-m", "fixture");
}
