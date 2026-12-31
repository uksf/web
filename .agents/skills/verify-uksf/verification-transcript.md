# Verification transcript

Generated 2026-12-31T12:53:52Z on the Linux host by the verify-uksf maintainer pass, from the web worktree root. Each `$` line is the exact command the script ran through `eval`, followed by its output and exit status. The variables are:

- `A`: the uksf/api checkout.
- `CHK`: `~/.pi/agent/skills/maintain-verification-skill/scripts/surface-check.mjs`, the checker that SKILL.md names under Entry-point coverage.
- `O`: a scratch folder for this run's output.
- `S`: `.agents/skills/verify-uksf/scripts`. `F`: `.agents/skills/verify-uksf/features`.

```text
## Web revisions
$ git rev-parse origin/main
21f05fa8f0c7adb125047e97d3146c8e3808e326
[exit 0]

$ git merge-base HEAD origin/main
21f05fa8f0c7adb125047e97d3146c8e3808e326
[exit 0]

$ git diff --stat $(git merge-base HEAD origin/main) -- $S
 .agents/skills/verify-uksf/scripts/next-site.mjs | 1 +
 1 file changed, 1 insertion(+)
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

This table lists each `result.json` that the drives wrote on 2026-12-31, in run order. Web base `21f05fa8`, API `aa974189`, database `devLocal`. Each drive ran as `node $S/drive-<name>.mjs "$R" "$ID" "$S"`, and `signup` and `application-details` ran as `drive-signup.mjs` with `--details`. The first run used the base scripts. The later runs used the committed scripts, which differ only in the signal that ends a stalled React build (`next-site.mjs`).

| Drive | Run | Result |
|---|---|---|
| application-details | `v20261231121814-a668a4be30e4919e` | pass |
| signup | `v20261231121814-a668a4be30e4919e` | pass |
| mission | `v20261231121814-a668a4be30e4919e` | pass |
| reinstatement | `v20261231121814-a668a4be30e4919e` | stops before its write, control visible |
| availability | `v20261231121814-a668a4be30e4919e` | stops before its write, control visible |
| server | `v20261231121814-a668a4be30e4919e` | fail: page load timeout |
| unit | `v20261231121814-a668a4be30e4919e` | fail: page load timeout |
| build | `v20261231121814-a668a4be30e4919e` | pass |
| feedback | `v20261231121814-a668a4be30e4919e` | fail: the React build did not finish, and the pass killed it by hand |
| server | `v20261231124144-920416cb91752f1f` | pass |
| unit | `v20261231124144-920416cb91752f1f` | pass |
| lifecycle | `v20261231124216-c5c41b4c230c7879` | pass |
| feedback | `v20261231124216-c5c41b4c230c7879` | pass |
| steam | `v20261231124615-7556f161233ae89e` | pass |

Two more runs carried a hand-written probe that is not part of this skill. It checked statements that the drivers do not reach:

| Run | Observed |
|---|---|
| `v20261231124641-b89a0b23c5cbe974` | On the seeded game server: a `mission_started` enqueued before the process, one without `map`, a complete one for the session that was then current, `mission_ended` with `saved` true, and a complete `mission_started` after the end. |
| `v20261231124719-113f913124d3992f` | On the seeded game server: a complete `mission_started`, then `mission_ended` with `saved` false, and the React lifecycle page after each. |

Both probe runs also opened three React pages with the run account. Reinstate was enabled for the seeded discharge and was not clicked. The recruitment page had a switch in each SR1 activity row and no personal switch. The unit editor kept Save disabled on two untouched units and on a taken name, and enabled Save on a free name.

In run `v20261231121814-a668a4be30e4919e` the server, unit, and feedback drives failed while every doctor was healthy. SKILL.md gives the memory measurements under Doctor. In run `v20261231124615-7556f161233ae89e` the doctor after the Steam drive failed only the connection check, on one connection to `2.16.194.156:443`. No drive followed it. After each `down`, `cleanup.json` counted 0 remaining records.

A stand-in build that handles SIGTERM and exits by itself after 230 seconds tested the build time limit. With the base `next-site.mjs`, `buildNext` returned only when that build exited. With the committed one, it returned after 180 seconds.
