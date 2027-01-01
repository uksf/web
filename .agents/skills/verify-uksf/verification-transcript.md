# Verification transcript

Generated 2027-01-01T12:34:36Z on the Linux host by the verify-uksf maintainer pass, from the web worktree root. Each `$` line is the exact command the script ran through `eval`, followed by its output and exit status. The variables are:

- `A`: the uksf/api checkout.
- `CHK`: `~/.pi/agent/skills/maintain-verification-skill/scripts/surface-check.mjs`, the checker that SKILL.md names under Entry-point coverage.
- `O`: a scratch folder for this run's output.
- `S`: `.agents/skills/verify-uksf/scripts`. `F`: `.agents/skills/verify-uksf/features`.

```text
## Web revisions
$ git rev-parse origin/main
1972937481494819e6e6b60f91905b89d93f66f4
[exit 0]

$ git merge-base HEAD origin/main
1972937481494819e6e6b60f91905b89d93f66f4
[exit 0]

$ git diff --stat $(git merge-base HEAD origin/main) -- $S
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

This table lists each `result.json` that the drives wrote on 2027-01-01, in run order. Web base `19729374`, API `aa974189`, database `devLocal`. Each drive ran as `node $S/drive-<name>.mjs "$R" "$ID" "$S"`, and `signup` and `application-details` ran as `drive-signup.mjs` with `--details`. All runs used the committed scripts, which this pass did not change.

| Drive | Run | Result |
|---|---|---|
| application-details | `v20270101121851-ea3acc23c20306e0` | pass |
| signup | `v20270101121851-ea3acc23c20306e0` | pass |
| mission | `v20270101121851-ea3acc23c20306e0` | pass |
| reinstatement | `v20270101122127-b3763360282eb719` | stops before its write, control visible |
| availability | `v20270101122127-b3763360282eb719` | stops before its write, control visible |
| server | `v20270101122158-b7e0efa1a2b6da7b` | pass |
| unit | `v20270101122158-b7e0efa1a2b6da7b` | pass |
| build | `v20270101122230-3bd6eb3118ab5965` | pass |
| lifecycle | `v20270101122401-83405d53ecd50f30` | pass |
| feedback | `v20270101122802-2ac2117b034d66d7` | pass |
| steam | `v20270101122834-2332b9b11fb6cb84` | pass |

Six probes that are not part of this skill checked statements that the drivers do not reach. The first ran after the mission drive, and the others had their own runs:

| Run | Observed |
|---|---|
| `v20270101121851-ea3acc23c20306e0` | The malformed event bodies with no protocol header, 2, and 3: the codes and texts in game-server-mission-events.md. `GET /accounts/exists` with the run email: `false` unencoded, `true` encoded. |
| `v20270101122254-a7190ae2f2d6c350` | A wrong confirmation code, a resend, the React application sign-in link, the React header at 640px and 639px, and the React Steam failure message on Communications. |
| `v20270101122323-d99fbbe07e2a06e1` | On React pages: Reinstate enabled and not clicked, 5 SR1 activity rows with 5 switches and no personal switch, the unit editor's Save on two untouched units, a taken name, and a free name, and the Steam failure message on `/profile` and `/application`. |
| `v20270101122945-6368cf911dd2adb3` | The same probe as run `v20270101122254-a7190ae2f2d6c350`, with the wrong-code dialog read 2 seconds after it opened: still no message. |
| `v20270101123015-7b23dfc626b44d5c` | The React server editor. The probe stopped when its click on "Show Server password" timed out. |
| `v20270101123131-e8d3aba6a1104c6c` | The React server editor again with that button measured, and the lifecycle page's failed, refresh-failed, and empty states. |

In run `v20270101122834-2332b9b11fb6cb84` the doctor after the Steam drive failed only the connection check, on one connection to `23.220.112.216:443`, which was an address of `steamcommunity.com` that day. No drive followed it. Every other doctor was healthy. After each `down`, `cleanup.json` counted 0 remaining records.
