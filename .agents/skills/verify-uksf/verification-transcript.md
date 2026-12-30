# Verification transcript

Generated 2026-12-30T12:36:35Z on the Linux host by the verify-uksf maintainer pass, from the web worktree root. Each `$` line is the exact command the script ran through `eval`, followed by its output and exit status. The variables are:

- `A`: the uksf/api checkout.
- `CHK`: `~/.pi/agent/skills/maintain-verification-skill/scripts/surface-check.mjs`, the checker that SKILL.md names under Entry-point coverage.
- `O`: a scratch folder for this run's output.
- `S`: `.agents/skills/verify-uksf/scripts`. `F`: `.agents/skills/verify-uksf/features`.

```text
## Web revisions
$ git rev-parse origin/main
ff1fe42eaaedaf7d665ce1bec4c5d5c5d9d2a65f
[exit 0]

$ git merge-base HEAD origin/main
ff1fe42eaaedaf7d665ce1bec4c5d5c5d9d2a65f
[exit 0]

$ git diff --stat $(git merge-base HEAD origin/main) -- $S
 .agents/skills/verify-uksf/scripts/drive-mission.mjs | 6 +++---
 .agents/skills/verify-uksf/scripts/uksf-verify.sh    | 5 +++--
 2 files changed, 6 insertions(+), 5 deletions(-)
[exit 0]

## API revision
$ git -C "$A" rev-parse origin/main
aa974189450199e60019c72e2b5f3e36658d647b
[exit 0]

## Surface reader against API origin/main
$ node $S/surface.mjs --api-repo "$A" --api-ref origin/main > "$O/surface.txt"
[exit 0]

$ wc -l < "$O/surface.txt"
503
[exit 0]

## Checker on the candidate feature files
$ node "$CHK" $F < "$O/surface.txt"
{"total":503,"mapped":72,"unmapped":430,"excluded":1,"unclaimed":[],"stale":[],"unverified":[],"ignored":[],"unparsed":[]}
[exit 0]

## Checker on the base feature files
$ git archive $(git merge-base HEAD origin/main) $F | tar -x -C "$O/base"
[exit 0]

$ node "$CHK" "$O/base/$F" < "$O/surface.txt"
{"total":503,"mapped":72,"unmapped":430,"excluded":1,"unclaimed":[],"stale":[],"unverified":[],"ignored":[],"unparsed":[]}
[exit 0]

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
# tests 10
# pass 10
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

$ (node --test $S/dotnet-run-scope.test.mjs 2>&1 | grep -E '^# (tests|pass|fail)'; exit ${PIPESTATUS[0]})
# tests 10
# pass 10
# fail 0
[exit 0]

$ (node --test $S/git-fixture.test.mjs 2>&1 | grep -E '^# (tests|pass|fail)'; exit ${PIPESTATUS[0]})
# tests 4
# pass 4
# fail 0
[exit 0]

$ (node --test $S/uksf-verify-dotnet.test.mjs 2>&1 | grep -E '^# (tests|pass|fail)'; exit ${PIPESTATUS[0]})
# tests 15
# pass 15
# fail 0
[exit 0]
```

## Live drives

This table lists each `result.json` that the drives wrote on 2026-12-30, in run order. Web base `ff1fe42e`, API `aa974189`, database `devLocal`. Each drive ran as `node $S/drive-<name>.mjs "$R" "$ID" "$S"`, and `signup` and `application-details` ran as `drive-signup.mjs` with `--details`. The first two runs used the base scripts. The second of them also had `DOTNET_gcServer=0` and a 1024 MB Node heap limit in the environment of `up`. The last three runs used the committed scripts.

| Drive | Run | Result |
|---|---|---|
| signup | `v20261230121513-bc5d7423dc46a65b` | fail: `dotnet` data check timeout |
| mission | `v20261230121513-bc5d7423dc46a65b` | fail: `mission_started` answered 200, the base driver expected 202 |
| reinstatement | `v20261230121513-bc5d7423dc46a65b` | stops before its write, control visible |
| availability | `v20261230121513-bc5d7423dc46a65b` | fail: page load timeout |
| server | `v20261230121513-bc5d7423dc46a65b` | fail: page load timeout |
| unit | `v20261230121513-bc5d7423dc46a65b` | fail: page load timeout |
| build | `v20261230121513-bc5d7423dc46a65b` | fail: `dotnet` timeout |
| application-details | `v20261230122521-911830af0dac1f0b` | pass |
| signup | `v20261230122521-911830af0dac1f0b` | pass |
| mission | `v20261230122521-911830af0dac1f0b` | fail: `mission_started` answered 200, the base driver expected 202 |
| application-details | `v20261230122612-881226c9bf5488b2` | pass |
| signup | `v20261230122612-881226c9bf5488b2` | pass |
| mission | `v20261230122612-881226c9bf5488b2` | pass |
| reinstatement | `v20261230122612-881226c9bf5488b2` | stops before its write, control visible |
| availability | `v20261230122612-881226c9bf5488b2` | stops before its write, control visible |
| server | `v20261230122612-881226c9bf5488b2` | pass |
| unit | `v20261230122612-881226c9bf5488b2` | pass |
| build | `v20261230122612-881226c9bf5488b2` | pass |
| feedback | `v20261230122612-881226c9bf5488b2` | pass |
| lifecycle | `v20261230122612-881226c9bf5488b2` | pass |
| steam | `v20261230123214-e6bc986913adb40a` | pass |
| mission | `v20261230123309-e56726b403b937e0` | pass |

Two of these runs also carried hand-written probes that are not part of this skill. They checked statements that the drivers do not reach:

| Run | Observed |
|---|---|
| `v20261230122612-881226c9bf5488b2` | The status codes for a repeated `mission_started`, a `mission_started` without `map`, presence events with an earlier `X-Enqueued-At`, a repeated connect, `mission_ended` with `saved` false, event types that are not acknowledged, and malformed bodies under each protocol header. |
| `v20261230123309-e56726b403b937e0` | Each session event with a `sessionId` of `nil`, `null`, `any`, and `<null>`. Only `any` parses. With it, `mission_ended` answered 503 and the other three answered 200. |

In run `v20261230121513-bc5d7423dc46a65b` five drives timed out while every doctor was healthy. SKILL.md gives the memory measurements under Doctor. In run `v20261230123214-e6bc986913adb40a` the doctor after the Steam drive failed only the connection check, on one connection to `2.16.194.156:443`, an address of `steamcommunity.com` that day. No drive followed it. After each `down`, `cleanup.json` counted 0 remaining records.
