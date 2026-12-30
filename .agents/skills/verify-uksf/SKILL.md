---
name: verify-uksf
description: Drive the real UKSF website, API, and the API's Arma game-server surface on a local verify-mode instance against devLocal, and capture proof. Use to verify a web or API change the way a user or the game does it - sign-up, sign-in, game-server events - before you call it done.
---

# Verify UKSF

This skill starts its own UKSF API and web dev server, drives them the way a user or the Arma extension does, and keeps the evidence. It never drives an instance it did not start.

- Web checkout: the repo that holds this skill (`UKSF_WEB_DIR` overrides it).
- API checkout: `~/Workspace/uksf/api` (`UKSF_API_DIR` overrides it). Use the same letter case every time: the .NET build cache stores absolute paths, and mixing `UKSF/api` with `uksf/api` fails the build with missing project references. It must hold the gitignored `UKSF.Api/appsettings.Development.json`, which points at the shared `devLocal` Mongo database, and it must include API commit `a61e4070` or later, which keeps verify-mode logs out of Mongo. The doctor fails on an older API. When a session has no API checkout, clone `uksf/api` and write `UKSF.Api/appsettings.Development.json` with mode 600 and one top-level key, `appSettings`. Inside it, set `environment` to `Development`, `webUrl` and `redirectUrl` to `http://localhost:4200`, `apiUrl` and `redirectApiUrl` to `http://localhost:5500`, `connectionStrings` to `{ "database": "" }`, and `secrets` to `{ "tokenKey": "" }`.
- Run state and evidence: `~/.uksf-verify/runs/<run-id>/` (`UKSF_VERIFY_HOME` overrides the root).
- Host: macOS. It needs a .NET SDK of the major version in the API's `TargetFramework` (`up` finds or installs it, see .NET SDK choice), bun in `~/.bun/bin`, `node_modules` installed in the web checkout (`bun install`; on 2026-10-11 a `node_modules` symlinked to another worktree's built `styles.css` without errors, checked through `up`, `doctor` and `down` only, with no driver run), and Google Chrome. Set `PLAYWRIGHT_CHROME_PATH` to use another Chrome build.
- Linux host: the same tools, with no Google Chrome. Without `PLAYWRIGHT_CHROME_PATH`, the signup driver uses Playwright's own Chromium headless shell. Install it once with `bun x playwright@<the web lockfile version> install chromium-headless-shell`. Factory setup installs it for pi-author, with the .NET SDK and bun. The shell in `~/.cache/ms-playwright` must be the build that the web lockfile's Playwright names. When it is missing, the drive fails at `browserType.launch: Executable doesn't exist at .../chromium_headless_shell-<n>/...` after it reserved its evidence folders, so run `down` and `up` before you drive again. On 2026-12-03 the cache held only `chromium_headless_shell-1255`, its `.links` named a `bunx playwright@latest` install, and Playwright 1.58.2 needed `1208`. Each Playwright version in the web lockfile names its own shell build, so the shell goes missing again after a Playwright upgrade: on 2026-12-05 the web locked Playwright 1.61.1, which needed `1228`. It can also go missing with no upgrade: on 2026-12-06 the lockfile still named 1.61.1, the cache held only `chromium_headless_shell-1255`, and `.links` held only one `bunx playwright@latest` entry from that day. On 2026-12-21 it held `1208` and `1259` but not `1228` until the maintainer pass installed `1228`. Cause not known. Check `~/.cache/ms-playwright` before the first drive of a session. To restore it, run `node node_modules/playwright/cli.js install chromium-headless-shell` from the web checkout root. Set `UKSF_API_DIR` to the API checkout. The web build needs web `5453f2ce` or later (the chart.js file-name fix). On 2026-10-18 the signup, Details, and mission drives passed on the Linux host with an `appsettings.Development.json` that held only the devLocal Mongo connection, a token key, and the URLs. The Details drive still checked notification mail and wrote two `.eml` files. A factory session runs these drives only with `network: "private-loopback"`, because the drives use ports 5500, 4200, and 47999 on loopback. In a factory session, clacksd injects `UKSF_VERIFY_MONGO` and `UKSF_VERIFY_TOKEN_KEY`, and the API checkout's settings file holds no secrets. Set `UKSF_VERIFY_HOME` to a folder under `/tmp`, which is private to the session, so the run's `settings.json` never lands in the shared home or worktree. On Linux with `XDG_RUNTIME_DIR` unset, .NET 10.0.14 fails every `dotnet run` and `dotnet build` with `IOException ... 'NuGet-Migrations'` (dotnet/runtime#136802, seen on the Linux host on 2026-11-05). So `uksf-verify.sh`, `surface.mjs`, and the drivers' data checks (`dotnetEnv` in `verify-lib.mjs`) set it to `<UKSF_VERIFY_HOME>/xdg-runtime` when it is unset. They refuse that path when it is a symlink or another user owns it, and set it to mode 700. Test it with `node --test .agents/skills/verify-uksf/scripts/verify-lib.test.mjs`. A `dotnet` command you run by hand needs the same variable, which `uksf-verify.sh dotnet-env` prints.
- .NET SDK choice: `up` reads the major version of the API's `TargetFramework`, writes a `global.json` to the run folder that pins it (`net10.0` gives `10.0.100` with `rollForward` `latestFeature`), and builds from that folder. Without the pin, `dotnet` picks the newest SDK, and on 2026-11-24 SDK 11 failed a `net10.0` API build in `StaticWebAssets.JSModules.targets` ("scoped css bundles do not have matching endpoints"). `up` then uses the first dotnet folder that satisfies the pin: `~/.dotnet`, each `dotnet` on `PATH`, `<UKSF_VERIFY_HOME>/dotnet`, `<UKSF_VERIFY_HOME>/dotnet/net<major>`. When none does, it downloads `https://dot.net/v1/dotnet-install.sh` and installs the newest released SDK of that major into `<UKSF_VERIFY_HOME>/dotnet/net<major>`, which needs network access. It stages the install in the run folder and never deletes or replaces an existing SDK folder. If `net<major>` exists without a working SDK, `up` refuses and asks you to move it away. The installer's output is in `<run>/dotnet-install.log`. A failed install ends `up` before the build. When you set `DOTNET_ROOT`, `up` uses only that folder, and refuses when it has no SDK of the major. `up` records its choice in `<run>/dotnet-root`. `doctor`, `down`, and `dotnet-env` use it only while that run is active, and a new `up` never reads it.
- .NET project file: `up` accepts only a project file that exists and names `TargetFramework` once, on one plain `<TargetFramework>netN.M</TargetFramework>` line, with no `<!--` comment and no `Condition` anywhere in the file. It refuses every other shape, such as a `TargetFrameworks` list or a conditional `PropertyGroup`, instead of guessing.
- .NET writable state: `uksf-verify.sh` always sets `DOTNET_CLI_HOME` to `<UKSF_VERIFY_HOME>/dotnet-home` and `NUGET_PACKAGES` to `<UKSF_VERIFY_HOME>/nuget-packages`, because `~/.dotnet` is read-only in a factory session and the first build with an SDK writes a sentinel file. The earlier package cache (`NUGET_PACKAGES`, else `~/.nuget/packages`) becomes a read-only NuGet fallback folder, so packages it holds are not downloaded again. Before you run a driver or a `dotnet` command by hand, run `eval "$($S/uksf-verify.sh dotnet-env)"` after `up` and before `down`. It exports the selected SDK and these settings. `verify-side.sh` does this itself. Unset `DOTNET_ROOT` before you use that shell for an `up` with another API major.
- .NET tests: `node --test .agents/skills/verify-uksf/scripts/pin-api-sdk.test.mjs .agents/skills/verify-uksf/scripts/uksf-verify-dotnet.test.mjs .agents/skills/verify-uksf/scripts/dotnet-run-scope.test.mjs .agents/skills/verify-uksf/scripts/git-fixture.test.mjs` runs offline with a stub `dotnet`, a stub installer, and small project files. The code is in `scripts/uksf-verify-dotnet.sh`.

The feature map is in `features/README.md`. Read it before you drive anything.

## Launch

```bash
S=.agents/skills/verify-uksf/scripts
$S/uksf-verify.sh up
```

`up` takes the lock `$TMPDIR/uksf-verify.lock` atomically and writes the run id and the canonical `UKSF_VERIFY_HOME` into it, so a second `up` refuses while a run is active, whatever its home. It refuses when the web checkout has no `package.json`, when a package declared in `package.json` is missing from the web checkout's `node_modules` (run `bun install --frozen-lockfile` there), when port 5500 or 4200 is in use, or when an environment variable overrides API configuration (`appSettings__*`, `ConnectionStrings__*`, `Kestrel__*`, `ASPNETCORE_URLS`), or when `UKSF_FEATURE_OFF` contains `NOTIFICATIONS` (it overrides `UKSF_FEATURE_ON`). The run id is `v<UTC timestamp>-<16 random hex>`, so runs on different machines are very unlikely to collide. It copies the API settings file to `<run>/settings.json` (mode 600) and records its hash. When `UKSF_VERIFY_MONGO` or `UKSF_VERIFY_TOKEN_KEY` is set and not empty, its value replaces the database connection or the token key in that copy, and the API process alone receives it as `appSettings__connectionStrings__database` or `appSettings__secrets__tokenKey`. The script unsets both variables at start, so no other child process (the build, `jq`, the web server, the data tools) inherits them, and no command line carries them. These two names are not API overrides, so the refusal above does not apply to them, so every database lookup and the cleanup use exactly the configuration the API started with. It records a source id for both checkouts (a git tree hash of the working tree, written through a temporary index, so it covers binary, untracked, and deleted files), builds the API into `<run>/api-bin` with `--disable-build-servers`, so no MSBuild node or compiler server outlives the build, then starts:

- the API with `ASPNETCORE_ENVIRONMENT=Development`, `UKSF_VERIFY_MODE=1`, `UKSF_FEATURE_ON=NOTIFICATIONS` (honoured only by an API that has the seam, which forces notifications on for this process alone), and `UKSF_VERIFY_EMAIL_DIR=<run>/email`. An API with the seam also keeps `TEAMSPEAK` and `DISCORD` off in verify mode whatever the stored flags say. Verify mode runs no migrations, creates no startup scheduled jobs or indexes, loads no existing scheduled jobs, and starts no Teamspeak, Discord, queued builds, backups, game-server recovery, or NPC workers except the NPC trace writer, which still runs. Sign-up still creates and schedules the confirmation code's expiry job (see Data). It writes its own logs to stdout as `verify-log {json}` lines in `<run>/api.log`, not to Mongo, and prints `verify mode: database <name> at <host>:<port>`. Mail goes to `.eml` files in the run's `email` folder. The Discord client cannot connect in Development or verify mode.
- the web dev server (`ng serve --port 4200`) in its own process group, recorded at launch.

`up` starts the API with `DOTNET_gcServer=0` and the web server with a Node heap limit of 1024 MB (`WEB_HEAP_MB` in `uksf-verify.sh`), because a factory session on the Linux host slows down when it uses more than 3 GiB of memory. These limits apply only to the two processes. A driver or a `dotnet` command does not get them.

`up` runs every refusal check after it takes the lock and before it creates the run folder. A refusal or other failure before the run is recorded as current releases the lock, deletes the run folder, and leaves another run's lock alone. If writing the run id into the lock fails, the lock stays; remove `$LOCK` by hand after checking no run holds it. Once `up` has recorded the run as current, a failed step runs `down` before `up` exits. A refusal before the lock, such as another active run, changes nothing.

Ready signals: the API log line `Application started`, and HTTP 200 from `http://localhost:4200/`. A cold `up` that builds the API takes a few minutes, and a warm .NET build cache brings it under a minute. `up` waits up to 120 seconds for the API to start (after the build) and then up to 240 seconds for the web server.

## Doctor

```bash
$S/uksf-verify.sh doctor
```

Run it after `up`, and again whenever a result looks wrong. Every `PASS` or `FAIL` line must be `PASS`. The three lines that start `API answered unauthenticated GET /accounts with:`, `API reports database:`, and `API connections now:` are informational: they print what the next check compares, and that check passes or fails:

- this run owns the lock, the API settings file is unchanged, the API process (by PID and start time) holds port 5500, and the run's web process group (by leader start time) holds port 4200 and serves this web checkout;
- the API and web source ids still match the ones recorded at `up`. The web source id covers this skill's own folder, so an edit to a feature file or script during a run fails this check (seen in one run). Edit the skill only between `down` and `up`;
- the API log shows both verify-mode skip lines and no Discord connection;
- `GET /accounts` without a token is rejected with 401 (the sign-up drive proves that a valid sign-in works);
- the database the API itself reports is `devLocal` on the server named in the settings file;
- in a snapshot of the API's connections, every remote end is a Mongo server address on the Mongo port, and every loopback end is this run's port 5500 or 4200.

If a line fails, run `down`, fix the cause, and start again. Do not drive a run that failed its doctor. A doctor right after `up` sometimes fails only the 401 check, cause not known. Example: on 2026-12-05 on the Linux host the first doctor failed it, a manual `curl` then got 401, and a second doctor passed with no change. On 2026-12-06 the first doctor failed it the same way, and a manual `curl` then got 401. The doctor prints the status it got on the line `API answered unauthenticated GET /accounts with:`. That check's `curl` gives up after 5 seconds (`http_status` in `uksf-verify-lib.sh`), and a timeout prints `000`. Treat it like any other failure: run `down`, then `up` and the doctor again. A host under heavy load can fail more checks at once. On 2026-12-21 on the Linux host, while four other agents ran, the first doctor got `000` from the 401 check, printed `expected: unknown` for the database, and saw one API connection to `48.214.152.142:443`. After `down` and `up`, the next run's doctor printed `doctor: healthy` with only the Mongo connection.

Page loads can also time out before any doctor in the run has failed. On 2026-12-29 on the Linux host, the sign-in and availability drives of one run failed with `page.goto: Timeout 30000ms exceeded`. The doctor between them was healthy. The doctor after the availability drive failed the connection check, on `48.214.152.142:443`. The server, unit, and build drives then ran in that run, against the rule above, and hit the same timeout. Those three attempts are not evidence about a healthy run, and the healthy doctors after them do not change that. In three later runs, with no change to the scripts, the sign-in, server, unit, and build drives passed. The availability drive loaded its page and found its control in each of them, then stopped before its write as designed, which is not a live pass. The cause of those timeouts was not measured.

The same timeouts came back on 2026-12-30 in run `v20261230121513-bc5d7423dc46a65b`, before `up` set the memory limits under Launch. Five drives timed out in `page.goto` or in `dotnet`, and every doctor was healthy. The session's cgroup was near its `memory.high` limit of 3 GiB, `memory.events` counted over 5 million `high` events, and `memory.pressure` showed about 16% stalled time. With the limits set, the later runs that day had no timeout. If a drive times out while the doctor is healthy, read `memory.current`, `memory.events`, and `memory.pressure` in the session's cgroup folder, `/sys/fs/cgroup$(cut -d: -f3 /proc/self/cgroup)`.

## Drive

Each driver takes the run directory, the run id, and the scripts directory, and writes `result.json` plus screenshots or payloads under its own folder in `<run>/evidence/`: `signup` and `application-details` for `drive-signup.mjs`, `mission` for `drive-mission.mjs`. Each exits 0 only when its proof holds.

```bash
eval "$($S/uksf-verify.sh dotnet-env)"
R=$($S/uksf-verify.sh dir); ID=$($S/uksf-verify.sh run-id)
node $S/drive-signup.mjs "$R" "$ID" "$PWD/$S" --details
node $S/drive-mission.mjs "$R" "$ID" "$PWD/$S"
```

Each driver checks that its run folder is the active one, takes a lease in `<run>/drivers/<pid>`, reserves its evidence folder atomically (an existing folder refuses the drive), runs `uksf-verify.sh owned <run-id>`, checks that the records it is about to own do not exist yet (the account, its confirmation codes, and its funnel events; the account's application, comment threads, notifications, and unit memberships; or the mission session and its player stats), and only then adds their kind to `<run>/owned`. The sign-up drive pins the account by the id in the create response and writes it, the confirmation code id, and the funnel event ids to `<run>/account-writes.json` before it prints its result, or in its `finally` block when a caught failure ends the drive. A drive killed by SIGINT or SIGTERM before that point records no funnel ids. Cleanup does not depend on those records for the sign-up's children: it finds the confirmation codes by the run email, their expiry jobs by those codes, and the funnel events by the run's `visitorId`, which the preflight proved empty before the run took ownership. The email and the `visitorId` are reserved for verify runs. The analytics endpoint is anonymous and stores any `visitorId` a client sends, so cleanup treats every event with `verify-<run-id>` as the run's, including one that another client posts under that id on purpose. The mission preflight does not count `missionStats` or the `missionStatsEvents*` collections, which cleanup also deletes by `missionSessionId`. The session id `verify-<run-id>` is reserved for verify runs, so cleanup treats every record under it as the run's. Database lookups use `<run>/settings.json`, not the current `UKSF_API_DIR` or settings file. The mission driver re-runs `owned` before every event it posts.

- `drive-signup.mjs` uses Playwright against the web UI. Run it from the web checkout root so it loads the repo's Playwright. With `--details` it also seeds the comms fields through `POST /accounts/verify/comms` and submits the application Details step.
- `drive-mission.mjs` replays game-server events into `POST /gameservers/events` exactly as the Arma extension sends them, and runs a fake game listener on port 47999 (`UKSF_VERIFY_LISTENER_PORT`) that records every command the API pushes back. It refuses a port that any `gameServers` record in `devLocal` uses.
- `verify-seed.cs` prepares and applies the run's fixtures: `dotnet run --disable-build-servers $S/verify-seed.cs -- $R/settings.json <run-id> <account-id> prepare|apply|running`. `prepare` records ids and writes nothing, and keeps the recorded ids and ports once they are applied. `running` gives the applied server a process id that no host issues, for `drive-lifecycle.mjs` only. `apply` writes only those ids.
- `drive-steam.mjs`, `drive-reinstatement.mjs`, `drive-availability.mjs`, `drive-server.mjs`, `drive-unit.mjs`, `drive-build.mjs`, `drive-lifecycle.mjs`, and `drive-feedback.mjs` drive the flows in `features/`. A flow that would change a shared record reports `blocked` and `controlVisible`, has no `pass` field, and does not click the control. It is not a live pass of that flow. `drive-checks.mjs` holds the checks that several outcomes depend on: the settled form, the push time limit, the exact Reinstate button, and the masked screenshot. Test them with `node --test $S/drive-checks.test.mjs`, which needs Playwright's Chromium headless shell and no running instance. `next-site.mjs` builds the React site for `drive-feedback.mjs` and `drive-lifecycle.mjs`. No server runs on port 4300. The browser context answers every request for `http://localhost:4300` from the build files, so another process on that port never receives a request or a credential. It serves only the regular files that the build wrote. A path that leaves the build, by encoded traversal or a symlink, gets the app page for a navigation and a 404 for an asset. Chrome gives such a page no local address, so the helper grants that origin the `local-network-access` permission, which its calls to the run's API need. Test it with `node --test $S/next-site.test.mjs`, which needs Playwright's Chromium headless shell, ports 4200, 4300, and 5500 free, and no running instance.
- `verify-data.cs` reads the run's records from `devLocal`: `dotnet run --disable-build-servers $S/verify-data.cs -- $R/settings.json account <email> [<account-id>]`, `application <account-id> <email>`, `funnel <run-id>`, `mission <session-id>`, or `gameserver-port <port>`. `verify-cleanup.cs` is the cleanup `down` runs. Every `dotnet run` in this harness passes `--disable-build-servers`, because a plain `dotnet run` of a `.cs` file leaves a `VBCSCompiler` server running after the command ends (seen on the Linux host on 2026-10-24). `verify-data.cs` exits 2 with its usage message when the settings file does not exist or the arguments are invalid. `verify-cleanup.cs` exits 2 when it has fewer than three arguments or the settings file does not exist, 3 when the settings name a database other than `devLocal`, and 4 for a malformed run id or an unknown record kind.

For a feature with no driver yet, follow its recipe in `features/` and save the same kind of evidence by hand.

## Evidence

- Drive the real user path: the web UI for a user feature, the extension's HTTP contract for a game feature. Do not call internal setters or write records behind the API. The one exception is a verify-mode-only API endpoint for a prerequisite a local run cannot reach, such as `POST /accounts/verify/comms` for the Teamspeak, Steam, and Discord links.
- Capture the action and the resulting state: a screenshot at each step, and the database record that the step produced.
- Check side effects next to what is visible: the account state in Mongo, the email file, the mission session, the commands pushed to the game.
- Verify mode is not a dry run. It skips the integrations listed under Launch, and everything else runs for real against `devLocal`.

Evidence stays in `<run>/evidence/` after cleanup. Quote its path in your report.

## Data

- `devLocal` holds copies of the real units, ranks, and accounts. A run may read them as-is.
- A run creates only records tagged with its run id or recorded by id: the account `verify+<run-id>@uksf-verify.invalid` with password `Verify-<run-id>-pw`, pinned by its id in `<run>/account-writes.json`, with its confirmation code and the code's expiry record in `scheduledJobs` (applying the code consumes both, so a finished sign-up leaves none to count on 2026-10-09); the application funnel events with `visitorId` `verify-<run-id>`; the comment threads and notifications its application submit wrote (`<run>/application-writes.json`); and the mission session `verify-<run-id>`. Cleanup also removes any player stats, mission stats, and raw mission events under that session, but the lifecycle replay in `drive-mission.mjs` creates none (one run removed 0 of each). Verify mode writes no log records to Mongo.
- The run owns the account it created, by id, and every record whose only subject is that account, such as a recruiter's notification linking to it. The rules are in `features/application-details.md` under Data.
- Never change shared records, feature flags, or variables in `devLocal`.
- A run may seed only its own fixtures, and only through `verify-seed.cs`. `prepare` records every id in `<run>/fixture-writes.json` and writes nothing. `apply` inserts only those ids, and sets `admin` and `membershipState` Member on the run account alone, after `account` is in `<run>/owned`. It refuses any database other than `devLocal`. The fixtures are one discharge, one stopped game server, one finished modpack build, and three units parented to an existing root that the seed does not change. `down` deletes them by those ids, deletes `steamLinkTransactions` for the run account, and recounts each to zero. It does not add the account to a shared unit, and it does not change a variable or a feature flag. The API serves accounts, discharges, units, and builds from memory. After apply, the drive puts the run account's own name back to Agent V, which reloads that account, then signs in and calls `GET /data/invalidate`. That reloads the caches. It does not write a shared record.

## Cleanup

```bash
$S/uksf-verify.sh down
```

`down` refuses unless the lock exists and belongs to this home's active run, and only one `down` runs per run (`<run>/teardown`). It waits up to 300 seconds for live driver leases, and refuses while any remain. `up` holds a lease in `<run>/drivers/` from creating the run folder until the run is up, so a `down` during startup waits instead of releasing the lock under it. It signals the API only while its PID has the recorded start time, and the web process group only while its leader has the recorded start time, and it checks that identity again before any forced kill. If a member of the web process group survives, or its leader is gone while members remain, `down` fails and keeps the run so you can stop them and retry. It never matches processes by name. A zombie counts as stopped: in a factory session PID 1 does not reap orphaned children, so the stopped API and web processes stay as zombies. A zombie with the recorded start time still counts as this run's process, so when the web leader is a zombie and other members of its group are alive, `down` still sends them `SIGKILL`. It then counts the records of each kind listed in `<run>/owned` (an account and its confirmation codes, its funnel events, its application's comment threads and notifications, or a mission session with its player stats, mission stats, and raw mission events) into `<run>/evidence/cleanup-dry-run.json`. It deletes and recounts every child record first, deletes the account by id and email only when every child recount is zero, then recounts the account, and writes the removed counts and the recounts to `<run>/evidence/cleanup.json`. A recount above zero fails `down`. It refuses when the account exists but its id was never recorded, when an application's threads are not exactly the recorded ones, or when the run's API minted a thread the manifest does not record. When a failed submit leaves comment threads that no attached application references, cleanup deletes none of them, and `down` exits 7 and prints the candidate ids for a person to check (see `features/application-details.md`). If cleanup fails for any other reason, `down` exits 1 and keeps the run active, so run it again to retry; a retry works with the account already gone. On success it deletes `<run>/api-bin` and `<run>/settings.json` (which holds secrets) and releases the lock. Run `down` after every attempt, including failed ones.

## Base versus head

`verify-pr` drives the PR base and the PR head one after the other, with `scripts/verify-side.sh` for each side and `scripts/api-worktree.sh` for API checkouts. Run `--help` on either for the full flags. The lock allows one run at a time, so never start the second side before the first has finished. When `verify-side.sh` starts a run, it returns only after `down`, the lock check, and the port checks. Bad input or an unsupported drive makes it exit before it starts a run.

`verify-side.sh --web-dir D --scripts-dir D --home D [--api-dir D] [--side N] --drive signup|details|mission` runs up, doctor, the drives in order, then `down`. Each step runs only when the previous one passed, so no drive ever runs after a failed `up` or doctor. Name `signup` and `details` together and only `details` runs, because it includes sign-up and sign-in and two drives cannot share a run. Each side needs its own `--home`, so its evidence folder stays separate.

Exit codes: 0 all passed, down clean, no lock, every port free; 1 up, doctor, or a drive failed after a clean `down`, or cleanup reported no recount (`cleanupRemaining: null`), or a lock or listener remains, or a port could not be inspected, or bad input; 2 `down` failed (including the cleanup inside a failed `up`), the run and lock are kept, and the shell-quoted retry command is printed. The last line is always JSON, on every exit path after the arguments are read. With `jq` on PATH and `verify-side-lib.sh` beside the script, `--help` prints the usage and exits 0 with no JSON. The normal line holds: side, run id, evidence path, `up` and `doctor`, each drive's result, `notes` (only `harness ran no Details checks` when a Details drive ran no Details checks, and `notificationMail: unsupported; any mail claim is unverified` on a passing Details drive whose mail status is unsupported; a plain failed drive gets no note), `cleanupRemaining`, lock, ports (`free`, `listening` or `error`), `downExit`, exit code, reason, retry. It needs `jq` and `lsof`. Without `jq`, or when building the normal line fails, it prints a fixed line with only `side`, `up`, `doctor`, `drives`, `exitCode` and `reason`, and exits non-zero. A `details` pass needs the driver's own `application-details/result.json` with `pass: true` and every Details check true; a harness that accepts `--details` but ran no Details checks is recorded as a fail. Quote that line and the evidence path in the verdict. Stop at the first non-zero side; do not remove worktrees until both sides exit 0.

Web worktrees are plain `git worktree add --detach` checkouts followed by `bun install --frozen-lockfile` in each. API worktrees use `api-worktree.sh add <sha> <path>` (the path must be lower case apart from a leading `$HOME`; copies the gitignored settings with mode 600) and `api-worktree.sh remove <path>` (deletes the copy, then the worktree; `--dry-run` shows the plan). Remove every worktree only after both sides tear down cleanly.

Every recipe keeps each side's run home under `$V`. To keep the homes somewhere else, set `V` to that folder.

Web PR: base and head web worktrees, the head's scripts on both sides, the same API checkout.

```bash
W=~/Workspace/uksf/web; P=~/.worktrees/web; B=<base-sha>; H=<head-sha>; V=~/.uksf-verify-pr
web_sides() {
  local side
  for side in base head; do
    $S/verify-side.sh --side $side --web-dir $P/vs-$side --scripts-dir $S --home $V/$side --drive details || return "$?"
  done
}
git -C $W fetch origin &&
mkdir -p $V &&
git -C $W worktree add --detach $P/vs-base $B && git -C $W worktree add --detach $P/vs-head $H &&
(cd $P/vs-base && bun install --frozen-lockfile) && (cd $P/vs-head && bun install --frozen-lockfile) &&
S=$P/vs-head/.agents/skills/verify-uksf/scripts &&
web_sides && git -C $W worktree remove $P/vs-base && git -C $W worktree remove $P/vs-head
```

Rerun that function shape for every drive the PR needs, with the same drives on both sides. The removals run only after both sides return 0; `|| return "$?"` keeps the failing side's status, where `|| break` would turn it into 0. After a stop, nothing is removed.

API PR: an API worktree per side, one web checkout shared by both, `--api-dir` per side. The API base must include `a61e4070` or its squash on main, `ed06088b`; `api-worktree.sh add` refuses a base without either.

```bash
W=~/Workspace/uksf/web; P=~/.worktrees/web; A=~/.worktrees/api; WEB=<web-sha>; B=<api-base-sha>; H=<api-head-sha>; V=~/.uksf-verify-pr
api_sides() {
  local side
  for side in base head; do
    $S/verify-side.sh --side api-$side --api-dir $A/vs-$side --web-dir $P/vs-web --scripts-dir $S --home $V/api-$side --drive signup || return "$?"
  done
}
git -C $W fetch origin &&
mkdir -p $V $A &&
git -C $W worktree add --detach $P/vs-web $WEB &&
(cd $P/vs-web && bun install --frozen-lockfile) &&
S=$P/vs-web/.agents/skills/verify-uksf/scripts &&
$S/api-worktree.sh add $B $A/vs-base && $S/api-worktree.sh add $H $A/vs-head &&
api_sides &&
$S/api-worktree.sh remove $A/vs-base && $S/api-worktree.sh remove $A/vs-head && git -C $W worktree remove $P/vs-web
```

Run Details as its own side with its own `--home`, because a single run cannot hold both sign-up and Details.

`remove` refuses a path that `add` did not create (no ownership marker), the main API checkout, a directory inside a worktree, and a settings file that is not the copy `add` made. Run it with `--dry-run` first to see the same checks without changes.

Harness comparison: when the PR changes this skill's scripts, the web or API variants exercise only the head's harness, so a harness regression is invisible. Pin one product checkout (`--web-dir` and `--api-dir` identical on both runs) and vary only `--scripts-dir`: once with the base's scripts, once with the head's, each with its own `--home`, one at a time. The head's `verify-side.sh` runs both; only the harness it points at differs. `verify-side.sh` reports every drive as `unsupported` and starts no run when the harness's `verify-cleanup.cs` lacks the recount (`remainingChecks[`), because that harness cannot prove its records are gone. Harnesses before the cleanup recount, such as `7cb6d74b`, cannot be compared.

```bash
W=~/Workspace/uksf/web; P=~/.worktrees/web; B=<base-sha>; H=<head-sha>; V=~/.uksf-verify-pr
harness_sides() {
  local label
  for label in base head; do
    $S/verify-side.sh --side harness-$label --web-dir $P/vs-head --scripts-dir $P/vs-$label/.agents/skills/verify-uksf/scripts --home $V/harness-$label --drive signup || return "$?"
  done
}
git -C $W fetch origin &&
mkdir -p $V &&
git -C $W worktree add --detach $P/vs-base $B && git -C $W worktree add --detach $P/vs-head $H &&
(cd $P/vs-base && bun install --frozen-lockfile) && (cd $P/vs-head && bun install --frozen-lockfile) &&
S=$P/vs-head/.agents/skills/verify-uksf/scripts &&
[ "$(git -C $P/vs-base rev-parse HEAD)" = "$(git -C $W rev-parse $B)" ] &&
[ "$(git -C $P/vs-head rev-parse HEAD)" = "$(git -C $W rev-parse $H)" ] &&
harness_sides && git -C $W worktree remove $P/vs-base && git -C $W worktree remove $P/vs-head
```

A drive that passes with the base harness and fails with the head harness is a regression, `FAIL`. A claim about the harness that cannot be compared is unverified, and unverified is `FAIL` when the PR's done-bar depends on it. Saying so in the verdict does not turn it into a pass. A base harness that lacks a requested drive (the `7cb6d74b` scripts have no Details drive) makes `verify-side.sh` report that drive as `unsupported`, exit 1, and start no run; that claim is then unverified for the base.

Old harnesses can leave records behind: `7cb6d74b` and earlier never tag the browser's random funnel visitor id, so their `down` reports `cleanupRemaining: null`, `verify-side.sh` exits 1, and the run's `applicationFunnelEvents` stay in devLocal. Report their ids and leave them; deleting records the run cannot prove it owns needs a person's decision.

Never publish raw `api.log`: it contains auth tokens. Quote evidence files (`result.json`, `cleanup.json`) instead.

After a stop, read the message, fix the cause, run `down` with that side's `UKSF_VERIFY_HOME` if it did not finish (exit 2 prints the exact command), and remove worktrees by hand.

## Arma beyond event replay

Event replay covers the API side of the game contract. For behaviour that needs the real game (SQF, extension loading, visuals), use the `arma-dev-test-server` skill on the game host.

## Upkeep

Keep this skill and `features/` true to the app with the `maintain-verification-skill` skill. Change them in the same commit as the code they describe.

## Entry-point coverage

`scripts/surface.mjs` lists every entry point from source: Angular routes (`web:`), routes of the React app in `next/` (`next:`), API controller endpoints read from the API repository at a Git ref (`api:`), SignalR hubs (`hub:`), and game event types from `GameServerEventHandler.cs` (`game:`). Each id must appear in one feature file's `## Entry points` or in `features/unmapped.md`. Check it from this checkout:

```bash
node .agents/skills/verify-uksf/scripts/surface.mjs --api-repo ~/Workspace/uksf/api --api-ref origin/main \
  | node ~/.pi/agent/skills/maintain-verification-skill/scripts/surface-check.mjs .agents/skills/verify-uksf/features
```

Web ids include redirect routes and the `**` route, because a user can open those URLs. `next:` ids are the `guarded` routes in `next/src/app/route-table.tsx`: the `routes` of every `next/src/app/pages/*/routes.tsx`, the `redirects` of `next/src/app/route-paths.ts`, and the `*` catch-all, listed as `next:/**` because a claim that ends in `*` matches by prefix. The development-only `/__states` route is not listed. `route-paths.ts` has no `pages` list: a `pages` export is refused, because those paths are not routes. `nextRoutes` in `scripts/surface-next.mjs` (exported again from `scripts/surface-lib.mjs`) never runs those files. It reads their top-level `const` declarations from the syntax tree and accepts only string and template literals, arrays and spreads, `as` and `satisfies` casts, expression-bodied arrow functions with plain or array-destructured parameters, calls of those functions, and `.map` with one of them. It skips imports, types, interfaces, and function declarations. It refuses every other statement or expression, so a top-level call, a condition, or an unknown identifier ends the run with `unsupported syntax`. An imported value is opaque: a path that uses one is refused. It also refuses a route that is not a `[path, value]` pair with a path that starts with `/`. It compares `appRoutes` and the `StatesHarness` line in `route-table.tsx`, and every non-import statement of `section-routes.ts`, with the known text (`NEXT_TABLE` and `NEXT_SECTIONS`) after the TypeScript printer reformats both sides, so layout and comments are ignored and string literals must match exactly, and refuses any difference, such as a placeholder `pages` spread put back into `appRoutes`, a route added beside `/__states`, or `/__states` without the `import.meta.env.DEV` gate. When `next/` changes those files, update the constants and the reader together. A web checkout with no `next/` folder gives no `next:` ids. Exit 0 means every id is claimed. Exit 1 prints the `unclaimed` and `stale` ids. Exit 2 means a missing input (no `node_modules`, no `dotnet`, a bad API ref) or a declaration the readers do not enumerate exactly. `scripts/surface-lib.mjs` reads Angular routes with the TypeScript compiler. `scripts/surface-api.cs` reads the API with the Roslyn C# parser. Comments never count. The only strings that count are routing-attribute templates and the string case labels of the `switch` on `gameServerEvent.Type`. It accepts one controller shape only: a public, non-generic `*Controller` class that derives directly from `ControllerBase` or `Controller`, has a class `[Route]`, and has a verb attribute on every public instance method. A partial controller counts as one class: its parts merge by namespace and name, read as identifier values so comments, `@`, and Unicode escapes do not split them, all parts must sit in one folder, and exactly one part carries the base list (API `CommandRequestsController` has three parts in `UKSF.Api/Controllers`). Partial actions are not supported: the reader refuses a partial method that is public or carries a routing attribute. It refuses every other class that MVC could discover, and a class declared twice without `partial` on every part. It also refuses using aliases on routing types, custom routing attributes, `[action]` tokens, non-literal or named-argument templates, `MapHub` declared in source, ids with whitespace or control characters, and `#if`-disabled code. `buildSurfaceApi` in `scripts/surface-api-build.mjs` builds the API reader for `surface.mjs` and the tests. Each process converts `surface-api.cs` to a project in its own new folder `~/.uksf-verify/surface-api-*`, builds it there, and removes that folder when it exits, so concurrent processes share no build output. A killed process leaves its folder behind. `UKSF_VERIFY_HOME` does not move this folder. Before it creates the folder or runs `dotnet`, `buildSurfaceApi` follows symlinks and refuses a location in the temp folder, or one where any folder on the path belongs to another user or is writable by group or others. If it refuses `~/.uksf-verify` for its mode, run `chmod go-w ~/.uksf-verify`. The folder holds a copy of `surface-api.cs`, the temp files of the SDK, and its own `global.json` and `Directory.*` build files, so the SDK does not read those files from a parent folder. It also holds a private NuGet package cache, HTTP cache, and lock folder. The build reads packages from the shared cache (`NUGET_PACKAGES`, else `~/.nuget/packages`) and never writes there, so it cannot collide with another restore. When the shared cache does not have the packages, each build downloads them. Test the readers and the build with `node --test .agents/skills/verify-uksf/scripts/surface-lib.test.mjs .agents/skills/verify-uksf/scripts/surface-api.test.mjs .agents/skills/verify-uksf/scripts/surface-api-build.test.mjs`. The files can run at the same time. The build tests restore into empty NuGet caches, so they need access to the NuGet source. Run `git -C <api repo> fetch` first when the ref is `origin/main`.
