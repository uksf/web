import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { dotnetEnv } from "./verify-lib.mjs";

const reader = fileURLToPath(new URL("./surface-api.cs", import.meta.url));

export function buildSurfaceApi() {
  const dotnetRoot = process.env.DOTNET_ROOT ?? join(process.env.HOME, ".dotnet");
  const env = { ...dotnetEnv(), DOTNET_ROOT: dotnetRoot, PATH: `${dotnetRoot}${delimiter}${process.env.PATH}`, DOTNET_NOLOGO: "1", DOTNET_CLI_TELEMETRY_OPTOUT: "1", DOTNET_SKIP_FIRST_TIME_EXPERIENCE: "1" };
  const copyDir = mkdtempSync(join(tmpdir(), "surface-api-"));
  const owned = [copyDir];
  process.on("exit", () => owned.forEach((dir) => rmSync(dir, { recursive: true, force: true })));
  const copy = join(copyDir, "surface-api.cs");
  copyFileSync(reader, copy);
  const build = spawnSync("dotnet", ["build", "--disable-build-servers", copy, "-getProperty:ArtifactsPath", "-getTargetResult:Build"], { env, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (build.error) throw new Error(`cannot run dotnet: ${build.error.message}`);
  if (build.status !== 0) throw new Error(`dotnet build of surface-api.cs exited ${build.status}: ${`${build.stdout}\n${build.stderr}`.trim()}`);
  const artifacts = JSON.parse(build.stdout).Properties?.ArtifactsPath;
  if (typeof artifacts !== "string" || basename(dirname(artifacts)) !== "runfile" || !basename(artifacts).startsWith("surface-api-")) throw new Error(`dotnet build of surface-api.cs reported an unexpected artifacts path ${JSON.stringify(artifacts)}`);
  owned.push(artifacts);
  return { env, args: ["run", "--no-build", "--disable-build-servers", copy] };
}
