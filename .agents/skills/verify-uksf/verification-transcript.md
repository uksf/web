# Verification transcript

Generated 2026-12-18T19:14:00Z on Arc by the verify-uksf maintainer pass, from the web worktree root. Each `$` line is the exact command the script ran through `eval`, followed by its output and exit status. The variables are:

- `A`: the uksf/api checkout.
- `CHK`: `~/.pi/agent/skills/maintain-verification-skill/scripts/surface-check.mjs`, the checker that SKILL.md names under Entry-point coverage.
- `O`: a scratch folder for this run's output.
- `S`: `.agents/skills/verify-uksf/scripts`. `F`: `.agents/skills/verify-uksf/features`.

```text
## Web revisions
$ git rev-parse origin/main
f11a8b7fa6eb220169c6ca28e3a801e445af9276
[exit 0]

$ git merge-base HEAD origin/main
f11a8b7fa6eb220169c6ca28e3a801e445af9276
[exit 0]

$ git merge-base --is-ancestor f11a8b7f origin/main
[exit 0]

$ git diff --stat $(git merge-base HEAD origin/main) HEAD -- . ':(exclude).agents'
[exit 0]

$ git diff --stat $(git merge-base HEAD origin/main) HEAD -- $S
[exit 0]

## API revision
$ git -C "$A" rev-parse origin/main
196ab9a29bd63257b625c4b2f3c490fa12a58ef0
[exit 0]

$ git -C "$A" merge-base --is-ancestor a066c11c origin/main
[exit 0]

$ git -C "$A" diff --stat a7e16d61 origin/main -- UKSF.Api.ArmaServer/Controllers
 .../Controllers/GameServerLifecycleController.cs       | 13 +++++++++++++
 .../Controllers/TelemetryStatisticsController.cs       | 18 ++++++++++++++++++
 2 files changed, 31 insertions(+)
[exit 0]

## Surface reader against API origin/main
$ node $S/surface.mjs --api-repo "$A" --api-ref origin/main > "$O/surface.txt"
[exit 0]

$ wc -l < "$O/surface.txt"
505
[exit 0]

$ node $S/surface.mjs --api-repo "$A" --api-ref a7e16d61 > "$O/surface-a7e16d61.txt"
[exit 0]

$ diff "$O/surface-a7e16d61.txt" "$O/surface.txt"
78a79
> api:GET /gameservers/lifecycle
149a151
> api:GET /telemetry/statistics
[exit 1]

## Checker on the candidate feature files
$ node "$CHK" $F < "$O/surface.txt"
{"total":505,"mapped":33,"unmapped":468,"excluded":4,"unclaimed":[],"stale":[],"unverified":[],"unparsed":[]}
[exit 0]

## Checker on the base feature files (f11a8b7f)
$ git archive f11a8b7f $F | tar -x -C "$O/base"
[exit 0]

$ node "$CHK" "$O/base/$F" < "$O/surface.txt"
{"total":505,"mapped":33,"unmapped":466,"excluded":4,"unclaimed":["api:GET /gameservers/lifecycle","api:GET /telemetry/statistics"],"stale":[],"unverified":[],"unparsed":[]}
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

```
