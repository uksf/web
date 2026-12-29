# Verification transcript

Generated 2026-12-29T12:41:46Z on the Linux host by the verify-uksf maintainer pass, from the web worktree root. Each `$` line is the exact command the script ran through `eval`, followed by its output and exit status. The variables are:

- `A`: the uksf/api checkout.
- `CHK`: `~/.pi/agent/skills/maintain-verification-skill/scripts/surface-check.mjs`, the checker that SKILL.md names under Entry-point coverage.
- `O`: a scratch folder for this run's output.
- `S`: `.agents/skills/verify-uksf/scripts`. `F`: `.agents/skills/verify-uksf/features`.

```text
## Web revisions
$ git rev-parse origin/main
ad496e9182b64c860dbe04603ffa02235b494ca3
[exit 0]

$ git merge-base HEAD origin/main
ad496e9182b64c860dbe04603ffa02235b494ca3
[exit 0]

$ git diff --stat $(git merge-base HEAD origin/main) -- $S
[exit 0]

## API revision
$ git -C "$A" rev-parse origin/main
1297bcb9642115efc7521e55dfdc04a60bf4b738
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

This table lists each `result.json` that the drives wrote on 2026-12-29, in run order. Web base `ad496e91`, API `1297bcb9`, database `devLocal`. Each drive ran as `node $S/drive-<name>.mjs "$R" "$ID" "$S"`, and `signup` and `application-details` ran as `drive-signup.mjs` with `--details`. Every run used the committed scripts.

| Drive | Run | Result |
|---|---|---|
| application-details | `v20261229121125-fc48aa97df388a11` | pass |
| signup | `v20261229121125-fc48aa97df388a11` | fail: page load timeout on sign-in |
| mission | `v20261229121125-fc48aa97df388a11` | pass |
| reinstatement | `v20261229121125-fc48aa97df388a11` | stops before its write, control visible |
| availability | `v20261229121125-fc48aa97df388a11` | fail: page load timeout |
| server | `v20261229121125-fc48aa97df388a11` | fail: page load timeout |
| unit | `v20261229121125-fc48aa97df388a11` | fail: page load timeout |
| build | `v20261229121125-fc48aa97df388a11` | fail: page load timeout |
| application-details | `v20261229122403-f4c04f137c532b07` | pass |
| signup | `v20261229122403-f4c04f137c532b07` | pass |
| availability | `v20261229122403-f4c04f137c532b07` | stops before its write, control visible |
| server | `v20261229122403-f4c04f137c532b07` | pass |
| unit | `v20261229122403-f4c04f137c532b07` | pass |
| build | `v20261229122403-f4c04f137c532b07` | pass |
| reinstatement | `v20261229122403-f4c04f137c532b07` | stops before its write, control visible |
| feedback | `v20261229122403-f4c04f137c532b07` | pass |
| lifecycle | `v20261229122403-f4c04f137c532b07` | pass |
| steam | `v20261229122403-f4c04f137c532b07` | refused: the run account already existed, and this drive needs a new one |
| steam | `v20261229123014-3460babf3ace1779` | pass |
| feedback | `v20261229123123-2eddc10347f2cf2b` | pass |
| application-details | `v20261229123704-1d511453bc0e1635` | pass |
| signup | `v20261229123704-1d511453bc0e1635` | pass |
| mission | `v20261229123704-1d511453bc0e1635` | pass |
| availability | `v20261229123704-1d511453bc0e1635` | stops before its write, control visible |
| server | `v20261229123704-1d511453bc0e1635` | pass |
| unit | `v20261229123704-1d511453bc0e1635` | pass |
| build | `v20261229123704-1d511453bc0e1635` | pass |
| application-details | `v20261229123907-eb915b75962bb5b3` | pass |
| signup | `v20261229123907-eb915b75962bb5b3` | pass |
| mission | `v20261229123907-eb915b75962bb5b3` | pass |
| availability | `v20261229123907-eb915b75962bb5b3` | stops before its write, control visible |
| server | `v20261229123907-eb915b75962bb5b3` | pass |
| unit | `v20261229123907-eb915b75962bb5b3` | pass |
| build | `v20261229123907-eb915b75962bb5b3` | pass |
| feedback | `v20261229123907-eb915b75962bb5b3` | pass |

Four of these runs also carried hand-written probes that are not part of this skill. They checked statements that the drivers do not reach:

| Run | Observed |
|---|---|
| `v20261229121125-fc48aa97df388a11` | The status codes and bodies for malformed game events under each protocol header, the 400 answers of the two old Steam start routes, `GET /accounts/exists` with a raw and an encoded address, and a repeated `mission_started` that left the session unchanged. |
| `v20261229122403-f4c04f137c532b07` | The React unit editor's refusals, and its disabled Save on an untouched unit. |
| `v20261229123123-2eddc10347f2cf2b` | The masks on secret inputs in a feedback capture. The browser answered the allowed check and the capture post, so nothing was stored. |
| `v20261229123907-eb915b75962bb5b3` | The React unit editor again, and Reinstate, enabled, in an open row of the React discharges page. The probe did not click Reinstate. |

In run `v20261229121125-fc48aa97df388a11` the doctor after the availability drive failed only the connection check, on one connection to `48.214.152.142:443`. The sign-in and availability drives had timed out before that check. The server, unit, and build drives then ran, against the rule in SKILL.md, and failed on page loads. Those three results are not evidence about a healthy run. The cause of the timeouts is not known. Runs `v20261229122403-f4c04f137c532b07` and `v20261229123907-eb915b75962bb5b3` set lower heap limits for .NET and Node. Run `v20261229123704-1d511453bc0e1635` did not. Its drives passed too, except availability, which found its control and stopped before its write. After each `down`, `cleanup.json` counted 0 remaining records.
