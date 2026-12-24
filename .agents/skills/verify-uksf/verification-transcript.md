# Verification transcript

Generated 2026-12-24T12:59:18Z on the Linux host by the verify-uksf maintainer pass, from the web worktree root. Each `$` line is the exact command the script ran through `eval`, followed by its output and exit status. The variables are:

- `A`: the uksf/api checkout.
- `CHK`: `~/.pi/agent/skills/maintain-verification-skill/scripts/surface-check.mjs`, the checker that SKILL.md names under Entry-point coverage.
- `O`: a scratch folder for this run's output.
- `S`: `.agents/skills/verify-uksf/scripts`. `F`: `.agents/skills/verify-uksf/features`.

```text
## Web revisions
$ git rev-parse origin/main
fcc8b5eec77df39cfd72fda3a77b30bbc5a3f088
[exit 0]

$ git merge-base HEAD origin/main
fcc8b5eec77df39cfd72fda3a77b30bbc5a3f088
[exit 0]

$ git diff --stat $(git merge-base HEAD origin/main) -- $S
 .../verify-uksf/scripts/drive-availability.mjs     |   5 +-
 .../skills/verify-uksf/scripts/drive-feedback.mjs  |  52 ++--
 .../skills/verify-uksf/scripts/drive-lifecycle.mjs |  59 ++---
 .agents/skills/verify-uksf/scripts/next-site.mjs   |  43 ++++
 .../skills/verify-uksf/scripts/next-site.test.mjs  | 286 +++++++++++++++++++++
 5 files changed, 368 insertions(+), 77 deletions(-)
[exit 0]

## API revision
$ git -C "$A" rev-parse origin/main
3b9c5ddfe3f77b0647fd6d12715e83f1d9a39270
[exit 0]

## Surface reader against API origin/main
$ node $S/surface.mjs --api-repo "$A" --api-ref origin/main > "$O/surface.txt"
[exit 0]

$ wc -l < "$O/surface.txt"
503
[exit 0]

## Checker on the candidate feature files
$ node "$CHK" $F < "$O/surface.txt"
{"total":503,"mapped":70,"unmapped":432,"excluded":1,"unclaimed":[],"stale":[],"unverified":[],"unparsed":[]}
[exit 0]

## Checker on the base feature files
$ git archive $(git merge-base HEAD origin/main) $F | tar -x -C "$O/base"
[exit 0]

$ node "$CHK" "$O/base/$F" < "$O/surface.txt"
{"total":503,"mapped":69,"unmapped":432,"excluded":1,"unclaimed":["game:lifecycle_participant"],"stale":[{"file":"unmapped.md","kind":"unmapped","pattern":"api:GET /dev-run/{runId}"},{"file":"unmapped.md","kind":"unmapped","pattern":"api:GET /dev-run/{runId}/status"},{"file":"unmapped.md","kind":"unmapped","pattern":"api:POST /dev-run"},{"file":"unmapped.md","kind":"unmapped","pattern":"game:mission_stats"},{"file":"unmapped.md","kind":"excluded","pattern":"api:POST /dev-run/internal/*"}],"unverified":[],"unparsed":[]}
[exit 1]

## Table tests
$ (node --test $S/surface-lib.test.mjs 2>&1 | grep -E '^# (tests|pass|fail)'; exit ${PIPESTATUS[0]})
# tests 7
# pass 7
# fail 0
[exit 0]

$ (node --test $S/surface-api.test.mjs 2>&1 | grep -E '^# (tests|pass|fail)'; exit ${PIPESTATUS[0]})
# tests 4
# pass 4
# fail 0
[exit 0]

$ (node --test $S/surface-api-build.test.mjs 2>&1 | grep -E '^# (tests|pass|fail)'; exit ${PIPESTATUS[0]})
# tests 19
# pass 19
# fail 0
[exit 0]

$ (node --test $S/pin-api-sdk.test.mjs 2>&1 | grep -E '^# (tests|pass|fail)'; exit ${PIPESTATUS[0]})
# tests 9
# pass 9
# fail 0
[exit 0]

$ (node --test $S/verify-lib.test.mjs 2>&1 | grep -E '^# (tests|pass|fail)'; exit ${PIPESTATUS[0]})
# tests 5
# pass 5
# fail 0
[exit 0]

$ (node --test $S/drive-checks.test.mjs 2>&1 | grep -E '^# (tests|pass|fail)'; exit ${PIPESTATUS[0]})
# tests 17
# pass 17
# fail 0
[exit 0]

$ (node --test $S/next-site.test.mjs 2>&1 | grep -E '^# (tests|pass|fail)'; exit ${PIPESTATUS[0]})
# tests 30
# pass 30
# fail 0
[exit 0]

```

## Live drives

This table lists each `result.json` that the drives wrote on 2026-12-24, in run order. Web base `fcc8b5ee`, API `3b9c5ddf`, database `devLocal`. The last row for a drive is its current result. Each drive ran as `node $S/drive-<name>.mjs "$R" "$ID" "$S"`, and `signup` and `application-details` ran as `drive-signup.mjs` with `--details`. The skill changed between runs. The last run used the committed scripts.

| Drive | Run | Result |
|---|---|---|
| application-details | `v20261224111210-398700d939b08451` | pass |
| availability | `v20261224111210-398700d939b08451` | stops before its write, control visible |
| build | `v20261224111210-398700d939b08451` | pass |
| mission | `v20261224111210-398700d939b08451` | pass |
| reinstatement | `v20261224111210-398700d939b08451` | stops before its write, control visible |
| server | `v20261224111210-398700d939b08451` | pass |
| signup | `v20261224111210-398700d939b08451` | pass |
| steam | `v20261224111210-398700d939b08451` | fail: Error: refusing: the run account already exists; this drive needs a new account |
| unit | `v20261224111210-398700d939b08451` | pass |
| feedback | `v20261224113337-864e94a27a67b22b` | pass |
| lifecycle | `v20261224113337-864e94a27a67b22b` | fail: TimeoutError: page.waitForResponse: Timeout 30000ms exceeded while waiting for event "response" |
| steam | `v20261224113337-864e94a27a67b22b` | pass |
| lifecycle | `v20261224113620-3338cbfb3f585137` | fail: TimeoutError: page.waitForResponse: Timeout 30000ms exceeded while waiting for event "response" |
| availability | `v20261224114046-d8c9ba37b524c829` | stops before its write, control visible |
| feedback | `v20261224114046-d8c9ba37b524c829` | pass |
| lifecycle | `v20261224114046-d8c9ba37b524c829` | pass |
| lifecycle | `v20261224114610-777d2d685c8fb089` | pass |
| availability | `v20261224120148-9ab298ba593e798c` | stops before its write, control visible |
| feedback | `v20261224120148-9ab298ba593e798c` | pass |
| lifecycle | `v20261224120148-9ab298ba593e798c` | pass |
| feedback | `v20261224120856-2a443560743c25db` | fail: Error: account lookup failed: spawnSync dotnet ENOENT |
| lifecycle | `v20261224120856-2a443560743c25db` | fail: Error: account lookup failed: spawnSync dotnet ENOENT |
| feedback | `v20261224120924-b44abb32d1804973` | pass |
| lifecycle | `v20261224120924-b44abb32d1804973` | pass |
| feedback | `v20261224123435-6f577d568c4fae8f` | fail: TimeoutError: locator.waitFor: Timeout 30000ms exceeded. |
| lifecycle | `v20261224123435-6f577d568c4fae8f` | pass |
| feedback | `v20261224124105-066ea6226a17bcf6` | pass |
| lifecycle | `v20261224124105-066ea6226a17bcf6` | pass |
| feedback | `v20261224125501-14d00ccb5883b96b` | pass |
| lifecycle | `v20261224125501-14d00ccb5883b96b` | pass |

After `down`, `cleanup.json` counted 0 remaining records in 10 of the 11 runs. The other run, `v20261224120856-2a443560743c25db`, created no records.
