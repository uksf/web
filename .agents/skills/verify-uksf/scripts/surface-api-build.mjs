import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, delimiter, join } from "node:path";
import { fileURLToPath } from "node:url";
import { dotnetEnv } from "./verify-lib.mjs";

const reader = fileURLToPath(new URL("./surface-api.cs", import.meta.url));
const sdkData = { win32: tmpdir, darwin: () => join(homedir(), "Library", "Application Support") }[process.platform] ?? (() => process.env.XDG_DATA_HOME || join(homedir(), ".local", "share"));

function removeOwned(copyDir) {
  const runfiles = join(sdkData(), "dotnet", "runfile");
  const built = existsSync(runfiles) ? readdirSync(runfiles).filter((name) => name.startsWith(`${basename(copyDir)}-`)) : [];
  for (const dir of [copyDir, ...built.map((name) => join(runfiles, name))]) rmSync(dir, { recursive: true, force: true });
}

export function buildSurfaceApi(source = reader) {
  const dotnetRoot = process.env.DOTNET_ROOT ?? join(process.env.HOME, ".dotnet");
  const env = { ...dotnetEnv(), DOTNET_ROOT: dotnetRoot, PATH: `${dotnetRoot}${delimiter}${process.env.PATH}`, DOTNET_NOLOGO: "1", DOTNET_CLI_TELEMETRY_OPTOUT: "1", DOTNET_SKIP_FIRST_TIME_EXPERIENCE: "1" };
  const copyDir = mkdtempSync(join(tmpdir(), "surface-api-"));
  process.on("exit", () => removeOwned(copyDir));
  const copy = join(copyDir, `${basename(copyDir)}.cs`);
  copyFileSync(source, copy);
  const build = spawnSync("dotnet", ["build", "--disable-build-servers", copy], { env, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (build.error) throw new Error(`cannot run dotnet: ${build.error.message}`);
  if (build.status !== 0) throw new Error(`dotnet build of surface-api.cs exited ${build.status}: ${`${build.stdout}\n${build.stderr}`.trim()}`);
  return { env, args: ["run", "--no-build", "--disable-build-servers", copy] };
}
