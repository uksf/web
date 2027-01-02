import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { accessSync, constants, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { after } from "node:test";
import { fileURLToPath } from "node:url";
import { gitRepository } from "./git-fixture.mjs";

export const harness = join(dirname(fileURLToPath(import.meta.url)), "uksf-verify.sh");
export const root = realpathSync(mkdtempSync(join(tmpdir(), "uksf-verify-dotnet-test-")));
after(() => rmSync(root, { recursive: true, force: true }));

export function executable(path, text) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text, { mode: 0o755 });
}

const commands = ["awk", "basename", "bash", "cat", "chmod", "cp", "cut", "date", "dirname", "env", "git", "grep", "head", "id", "mkdir", "mktemp", "mv", "node", "nohup", "openssl", "ps", "python3", "readlink", "rm", "rmdir", "sed", "shasum", "sleep", "sort", "tail", "touch", "tr", "uname", "wc", "jq"];

function isExecutable(path) {
  try {
    accessSync(path, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

export function forwardCommands(bin, hostPath) {
  for (const command of commands) {
    const real = hostPath.split(delimiter).map((entry) => join(entry, command)).find(isExecutable);
    assert.ok(real, `the test host has no ${command} on PATH`);
    executable(join(bin, command), `#!/bin/bash\nexec '${real}' "$@"\n`);
  }
}

export const fakeDotnet = (majors, calls) => `#!/bin/bash
[[ "$1" != --version ]] || { for major in ${majors.join(" ")}; do grep -q "\\"$major.0.100\\"" global.json && exit 0; done; exit 1; }
: > "$DOTNET_CLI_HOME/sentinel" && : > "$NUGET_PACKAGES/package" || exit 9
{ echo "ran=$0"; echo "found=$(command -v dotnet)"; echo "cwd=$PWD"; cat global.json; env; } > '${calls}'
if [[ -e '${calls}.succeed' ]]; then
  while (($#)); do [[ "$1" != -o ]] || out="$2"; shift; done
  mkdir -p "$out"
  printf '#!/bin/bash\\nenv\\necho "Application started"\\nexec sleep 60\\n' > "$out/UKSF.Api"
  chmod +x "$out/UKSF.Api"
  exit 0
fi
echo "stub build stops here"
exit 7
`;

const fakeCurl = (majors, calls) => `#!/bin/bash
[[ "$*" != *http_code* ]] || { printf 200; exit 0; }
while (($#)); do [[ "$1" != -o ]] || out="$2"; shift; done
cat > "$out" <<'INSTALL'
echo "$*" > '${calls}.install'
while (($#)); do [[ "$1" != --install-dir ]] || dir="$2"; shift; done
[[ -n "${majors.join("")}" ]] || { echo "stub channel has no SDK" >&2; exit 1; }
mkdir -p "$dir"
cat > "$dir/dotnet" <<'DOTNET'
${fakeDotnet(majors, calls)}DOTNET
chmod +x "$dir/dotnet"
INSTALL
`;

let count = 0;
export function workspace({ target = "net10.0", home = [], onPath = [], downloads = [], hostPath = process.env.PATH } = {}) {
  const dir = join(root, `case ${count++}`);
  const calls = join(dir, "calls");
  mkdirSync(join(dir, "tmp"), { recursive: true });
  mkdirSync(join(dir, "home", ".nuget", "packages"), { recursive: true });
  gitRepository(join(dir, "api"), {
    "UKSF.Api/UKSF.Api.csproj": `<Project>\n  <PropertyGroup>\n    <TargetFramework>${target}</TargetFramework>\n  </PropertyGroup>\n</Project>\n`,
    "UKSF.Api/appsettings.Development.json": '{"appSettings":{"connectionStrings":{},"secrets":{}}}',
  });
  gitRepository(join(dir, "web"), { "package.json": "{}", "node_modules/@angular/cli/bin/ng.js": "console.log(`heapMB=${require('node:v8').getHeapStatistics().heap_size_limit / 2 ** 20}\\nNODE_OPTIONS=${process.env.NODE_OPTIONS}\\nargs=${process.argv.slice(2).join(' ')}`); setTimeout(() => {}, 60_000);" });
  if (home.length) executable(join(dir, "home", ".dotnet", "dotnet"), fakeDotnet(home, calls));
  forwardCommands(join(dir, "bin"), hostPath);
  if (onPath.length) executable(join(dir, "system", "dotnet"), fakeDotnet(onPath, calls));
  executable(join(dir, "bin", "lsof"), "#!/bin/sh\nexit 1\n");
  executable(join(dir, "bin", "curl"), fakeCurl(downloads, calls));
  const verifyHome = join(dir, "verify");
  const run = (command, extra = {}) => {
    const env = { HOME: join(dir, "home"), TMPDIR: join(dir, "tmp"), PATH: `${join(dir, "bin")}:${join(dir, "system")}`, UKSF_VERIFY_HOME: verifyHome, UKSF_API_DIR: join(dir, "api"), UKSF_WEB_DIR: join(dir, "web"), UKSF_VERIFY_CGROUP_ROOT: join(dir, "cgroup"), ...extra };
    return spawnSync("bash", [harness, command], { env, encoding: "utf8" });
  };
  const build = () => {
    const text = readFileSync(calls, "utf8");
    return (name) => text.match(new RegExp(`^${name}=(.*)$`, "m"))?.[1];
  };
  const pinned = () => {
    const [id] = readdirSync(join(verifyHome, "runs"));
    return JSON.parse(readFileSync(join(verifyHome, "runs", id, "global.json"), "utf8"));
  };
  const letBuildSucceed = () => writeFileSync(`${calls}.succeed`, "");
  return { dir, run, build, pinned, letBuildSucceed, verifyHome, calls, installed: () => existsSync(`${calls}.install`) };
}

export function assertBuiltWith(space, sdkRoot, result) {
  assert.ok(existsSync(space.calls), `the build never ran: ${result.stderr}`);
  const seen = space.build();
  assert.equal(seen("ran"), join(sdkRoot, "dotnet"));
  assert.equal(seen("found"), join(sdkRoot, "dotnet"));
  assert.equal(seen("DOTNET_ROOT"), sdkRoot);
  assert.equal(readFileSync(join(seen("cwd"), "dotnet-root"), "utf8"), `${sdkRoot}\n`);
}
