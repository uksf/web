# Verification transcript

Generated 2026-12-17T19:56:59Z on Arc by the verify-uksf maintainer pass, from the web worktree root. Each `$` line is the exact command the script ran through `eval`, followed by its output and exit status. The variables are:

- `A`: the uksf/api checkout.
- `CHK`: `~/.pi/agent/skills/maintain-verification-skill/scripts/surface-check.mjs`, the checker that SKILL.md names under Entry-point coverage.
- `O`: a scratch folder for this run's output.
- `S`: `.agents/skills/verify-uksf/scripts`. `F`: `.agents/skills/verify-uksf/features`.

```text
## Web revisions
$ git rev-parse origin/main
a5ebfc7f439352828d681108c21d8e77ea7d12d7
[exit 0]

$ git merge-base HEAD origin/main
a5ebfc7f439352828d681108c21d8e77ea7d12d7
[exit 0]

$ git merge-base --is-ancestor a5ebfc7f origin/main
[exit 0]

$ git diff --stat $(git merge-base HEAD origin/main) HEAD -- . ':(exclude).agents'
[exit 0]

$ git diff --stat $(git merge-base HEAD origin/main) HEAD -- $S
[exit 0]

## API revision
$ git -C "$A" rev-parse origin/main
a7e16d6164691d262eec153ea891f511e5c205eb
[exit 0]

$ git -C "$A" merge-base --is-ancestor a7e16d61 origin/main
[exit 0]

$ git -C "$A" diff --stat b0336e31 origin/main -- UKSF.Api.ArmaServer/Controllers
 UKSF.Api.ArmaServer/Controllers/GameServersController.cs  | 4 ++--
 UKSF.Api.ArmaServer/Controllers/LocalhostOnlyAttribute.cs | 5 -----
 2 files changed, 2 insertions(+), 7 deletions(-)
[exit 0]

## Surface reader against API origin/main
$ node $S/surface.mjs --api-repo "$A" --api-ref origin/main > "$O/surface.txt"
[exit 0]

$ wc -l < "$O/surface.txt"
502
[exit 0]

$ grep -E '^api:[A-Z]+ /gameservers' "$O/surface.txt"
api:DELETE /gameservers/{id}
api:GET /gameservers
api:GET /gameservers/disabled
api:GET /gameservers/killall
api:GET /gameservers/{id}/log/download
api:GET /gameservers/{id}/mods
api:GET /gameservers/{id}/mods/reset
api:PATCH /gameservers
api:PATCH /gameservers/order
api:POST /gameservers/disabled
api:POST /gameservers/events
api:POST /gameservers/killall
api:POST /gameservers/{check}
api:POST /gameservers/{id}/kill
api:POST /gameservers/{id}/launch
api:POST /gameservers/{id}/mods
api:POST /gameservers/{id}/stop
api:PUT /gameservers
[exit 0]

$ node $S/surface.mjs --api-repo "$A" --api-ref b0336e31 > "$O/surface-b0336e31.txt"
[exit 0]

$ diff "$O/surface-b0336e31.txt" "$O/surface.txt"
[exit 0]

## Checker on the candidate feature files
$ node "$CHK" $F < "$O/surface.txt"
{"total":502,"mapped":33,"unmapped":465,"excluded":4,"unclaimed":[],"stale":[],"unverified":[],"unparsed":[]}
[exit 0]

## Checker on the base feature files (a5ebfc7f)
$ git archive a5ebfc7f $F | tar -x -C "$O/base"
[exit 0]

$ node "$CHK" "$O/base/$F" < "$O/surface.txt"
{"total":502,"mapped":33,"unmapped":465,"excluded":4,"unclaimed":[],"stale":[],"unverified":[],"unparsed":[]}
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
