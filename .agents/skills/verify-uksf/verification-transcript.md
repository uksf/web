# Verification transcript

Generated 2026-12-22T22:00:43Z on the Linux host by the verify-uksf maintainer pass, from the web worktree root. Each `$` line is the exact command the script ran through `eval`, followed by its output and exit status. The variables are:

- `A`: the uksf/api checkout.
- `CHK`: `~/.pi/agent/skills/maintain-verification-skill/scripts/surface-check.mjs`, the checker that SKILL.md names under Entry-point coverage.
- `O`: a scratch folder for this run's output.
- `S`: `.agents/skills/verify-uksf/scripts`. `F`: `.agents/skills/verify-uksf/features`.

```text
## Web revisions
$ git rev-parse origin/main
586ed6a279e677a30fa568aff5a6f3ba0d5ec6e5
[exit 0]

$ git merge-base HEAD origin/main
586ed6a279e677a30fa568aff5a6f3ba0d5ec6e5
[exit 0]

$ git diff --stat $(git merge-base HEAD origin/main) -- $S
 .../skills/verify-uksf/scripts/drive-checks.mjs    | 43 ++++++++++
 .../verify-uksf/scripts/drive-checks.test.mjs      | 94 ++++++++++++++++++++++
 .../skills/verify-uksf/scripts/drive-lifecycle.mjs | 16 ++--
 .../verify-uksf/scripts/drive-reinstatement.mjs    |  4 +-
 .../skills/verify-uksf/scripts/drive-server.mjs    |  6 +-
 .agents/skills/verify-uksf/scripts/drive-steam.mjs |  5 +-
 .agents/skills/verify-uksf/scripts/drive-unit.mjs  | 21 +++--
 .agents/skills/verify-uksf/scripts/verify-seed.cs  |  2 +-
 8 files changed, 168 insertions(+), 23 deletions(-)
[exit 0]

## API revision
$ git -C "$A" rev-parse origin/main
ae9cc413914c483173338a3e1e15ffc7eb415787
[exit 0]

## Surface reader against API origin/main
$ node $S/surface.mjs --api-repo "$A" --api-ref origin/main > "$O/surface.txt"
[exit 0]

$ wc -l < "$O/surface.txt"
509
[exit 0]

## Checker on the candidate feature files
$ node "$CHK" $F < "$O/surface.txt"
{"total":509,"mapped":63,"unmapped":442,"excluded":4,"unclaimed":[],"stale":[],"unverified":[],"unparsed":[]}
[exit 0]

## Checker on the base feature files
$ git archive $(git merge-base HEAD origin/main) $F | tar -x -C "$O/base"
[exit 0]

$ node "$CHK" "$O/base/$F" < "$O/surface.txt"
{"total":509,"mapped":63,"unmapped":433,"excluded":4,"unclaimed":["api:GET /feedback-captures","api:GET /feedback-captures/allowed","api:GET /feedback-captures/{id}","api:GET /feedback-captures/{id}/screenshot","api:GET /funding","api:POST /feedback-captures","api:POST /feedback-captures/{id}/resolve","api:POST /funding/ipn","api:POST /gameservers/stopall"],"stale":[],"unverified":[],"unparsed":[]}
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

```
