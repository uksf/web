import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { dotnetEnv } from "./verify-lib.mjs";

const source = fileURLToPath(new URL("./surface-api.cs", import.meta.url));
const lookupStops = {
  "global.json": "{}",
  "Directory.Build.props": "<Project />",
  "Directory.Build.targets": "<Project />",
  "Directory.Packages.props": "<Project />",
  "Directory.Build.rsp": "",
};

function trustedFolder(path) {
  const real = realpathSync(path);
  const refuse = (reason) => {
    throw new Error(`cannot build surface-api.cs under ${path}: ${reason}`);
  };
  const temporary = ["/tmp", tmpdir()].filter((dir) => existsSync(dir)).map((dir) => realpathSync(dir));
  for (let folder = real; ; folder = dirname(folder)) {
    if (temporary.includes(folder)) refuse(`${folder} is a temporary folder`);
    const { uid, mode } = statSync(folder);
    if (uid !== 0 && uid !== process.getuid()) refuse(`${folder} belongs to user id ${uid}`);
    if (mode & 0o022) refuse(`${folder} is writable by other users (mode ${(mode & 0o7777).toString(8)})`);
    if (folder === dirname(folder)) return real;
  }
}

export function trustedBuildRoot(root = join(homedir(), ".uksf-verify")) {
  const path = resolve(root);
  trustedFolder(dirname(path));
  mkdirSync(path, { recursive: true, mode: 0o700 });
  return trustedFolder(path);
}

export function stopParentLookup(dir) {
  for (const [name, text] of Object.entries(lookupStops)) writeFileSync(join(dir, name), text);
}

function privateNugetEnv(dir) {
  const sharedPackages = resolve(process.env.NUGET_PACKAGES || join(homedir(), ".nuget", "packages"));
  return {
    NUGET_PACKAGES: join(dir, "nuget", "packages"),
    NUGET_HTTP_CACHE_PATH: join(dir, "nuget", "http"),
    NUGET_SCRATCH: join(dir, "nuget", "scratch"),
    NUGET_FALLBACK_PACKAGES: [process.env.NUGET_FALLBACK_PACKAGES, existsSync(sharedPackages) && sharedPackages].filter(Boolean).join(";"),
  };
}

export function buildSurfaceApi(root) {
  const dir = mkdtempSync(join(trustedBuildRoot(root), "surface-api-"));
  process.on("exit", () => rmSync(dir, { recursive: true, force: true }));
  const dotnetRoot = resolve(process.env.DOTNET_ROOT || join(homedir(), ".dotnet"));
  const env = { ...dotnetEnv(), TMPDIR: join(dir, "tmp"), ...privateNugetEnv(dir), DOTNET_ROOT: dotnetRoot, PATH: `${dotnetRoot}:${process.env.PATH}`, DOTNET_NOLOGO: "1", DOTNET_CLI_TELEMETRY_OPTOUT: "1", DOTNET_SKIP_FIRST_TIME_EXPERIENCE: "1" };
  mkdirSync(env.TMPDIR);
  const copy = join(dir, "surface-api.cs");
  copyFileSync(source, copy);
  stopParentLookup(dir);
  const dotnet = (...args) => {
    const result = spawnSync("dotnet", args, { cwd: dir, env, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    if (result.error) throw new Error(`cannot run dotnet: ${result.error.message}`);
    if (result.status !== 0) throw new Error(`dotnet ${args.join(" ")} exited ${result.status ?? result.signal}: ${`${result.stdout}\n${result.stderr}`.trim()}`);
  };
  dotnet("project", "convert", copy, "-o", join(dir, "app"));
  dotnet("build", join(dir, "app", "surface-api.csproj"), "-o", join(dir, "out"), "--disable-build-servers", "-v", "quiet");
  return { env, dll: join(dir, "out", "surface-api.dll") };
}
