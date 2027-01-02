# Verification transcript

Generated 2027-01-02T12:32:43Z on the Linux host by the verify-uksf maintainer pass, from the web worktree root. Each `$` line is the exact command the script ran through `eval`, followed by its output and exit status. The variables are:

- `A`: the uksf/api checkout.
- `CHK`: `~/.pi/agent/skills/maintain-verification-skill/scripts/surface-check.mjs`, the checker that SKILL.md names under Entry-point coverage.
- `O`: a scratch folder for this run's output.
- `S`: `.agents/skills/verify-uksf/scripts`. `F`: `.agents/skills/verify-uksf/features`.

```text
## Web revisions
$ git rev-parse origin/main
a4d1bd3af33593d012d838046ad0158fc36ee68d
[exit 0]

$ git merge-base HEAD origin/main
a4d1bd3af33593d012d838046ad0158fc36ee68d
[exit 0]

$ git diff --stat $(git merge-base HEAD origin/main) -- $S
[exit 0]

## API revision
$ git -C "$A" rev-parse origin/main
f51b98b7ee3b30ab62cef11a97d8ae79e77dd593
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

This table lists each `result.json` that the drives wrote on 2027-01-02, in run order. Web base `a4d1bd3a`, API `f51b98b7`, database `devLocal`. Each drive ran as `node $S/drive-<name>.mjs "$R" "$ID" "$S"`, and `signup` and `application-details` ran as `drive-signup.mjs` with `--details`. All runs used the committed scripts, which this pass did not change.

| Drive | Run | Result |
|---|---|---|
| application-details | `v20270102121528-0690d71d9377f854` | pass |
| signup | `v20270102121528-0690d71d9377f854` | pass |
| mission | `v20270102121528-0690d71d9377f854` | pass |
| reinstatement | `v20270102122322-2652c0c9cee3b927` | stops before its write, control visible |
| availability | `v20270102122322-2652c0c9cee3b927` | stops before its write, control visible |
| server | `v20270102122322-2652c0c9cee3b927` | pass |
| unit | `v20270102122322-2652c0c9cee3b927` | pass |
| build | `v20270102122322-2652c0c9cee3b927` | pass |
| steam | `v20270102122423-98bcc08640c15eda` | pass |
| lifecycle | `v20270102122502-2a2e95f21a2c39c3` | pass |
| feedback | `v20270102122502-2a2e95f21a2c39c3` | pass |

Four probes that are not part of this skill checked statements that the drivers do not reach:

| Run | Observed |
|---|---|
| `v20270102121528-0690d71d9377f854` | The malformed and cut-off event bodies with no protocol header, 2, and 3: the codes and texts in game-server-mission-events.md. `GET /accounts/exists` with the run email: `false` unencoded, `true` encoded. |
| `v20270102122502-2a2e95f21a2c39c3` | The Angular discharges page with `PERSONNEL` as the only added role went to `/home`. The probe then stopped when its click on a discharge timed out. |
| `v20270102123004-25a7029b2f53dace` | The same probe without that click, on a new account: the button for each role, and the 403 and 400 answers of the SR1 write before and after the promotion. |
| `v20270102123004-25a7029b2f53dace` | On React pages: Reinstate enabled and not clicked, 5 SR1 activity rows with 5 switches and no personal switch, the unit editor's Save on two untouched units, a taken name, and a free name, and the Steam failure message on `/profile` and `/application`. |

In run `v20270102122423-98bcc08640c15eda` the doctor after the Steam drive failed only the connection check, on one connection to `23.220.112.216:443`, which was an address of `steamcommunity.com` that day. No drive followed it. Every other doctor was healthy. After each `down`, `cleanup.json` counted 0 remaining records.
