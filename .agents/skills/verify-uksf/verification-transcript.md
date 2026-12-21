# Verification transcript

Generated 2026-12-21T19:22:46Z on Arc by the verify-uksf maintainer pass, from the web worktree root. Each `$` line is the exact command the script ran through `eval`, followed by its output and exit status. The variables are:

- `A`: the uksf/api checkout.
- `CHK`: `~/.pi/agent/skills/maintain-verification-skill/scripts/surface-check.mjs`, the checker that SKILL.md names under Entry-point coverage.
- `O`: a scratch folder for this run's output.
- `S`: `.agents/skills/verify-uksf/scripts`. `F`: `.agents/skills/verify-uksf/features`.

```text
## Web revisions
$ git rev-parse origin/main
65af7d24d7ace94d312d7e337db7064e46962f9c
[exit 0]

$ git merge-base HEAD origin/main
65af7d24d7ace94d312d7e337db7064e46962f9c
[exit 0]

$ git diff --stat $(git merge-base HEAD origin/main) -- $S
[exit 0]

## API revision
$ git -C "$A" rev-parse origin/main
5186c46e4a7194dc38d41e34eae8a65eed5b176e
[exit 0]

$ git -C "$A" diff --stat 883a7998 origin/main -- "*Controller.cs" | tail -1
 14 files changed, 50 insertions(+), 197 deletions(-)
[exit 0]

## Surface reader against API origin/main
$ node $S/surface.mjs --api-repo "$A" --api-ref origin/main > "$O/surface.txt"
[exit 0]

$ wc -l < "$O/surface.txt"
494
[exit 0]

## Checker on the candidate feature files
$ node "$CHK" $F < "$O/surface.txt"
{"total":494,"mapped":33,"unmapped":458,"excluded":3,"unclaimed":[],"stale":[],"unverified":[],"unparsed":[]}
[exit 0]

## Checker on the base feature files
$ git archive $(git merge-base HEAD origin/main) $F | tar -x -C "$O/base"
[exit 0]

$ node "$CHK" "$O/base/$F" < "$O/surface.txt"
{"total":494,"mapped":33,"unmapped":457,"excluded":3,"unclaimed":["api:POST /version/update"],"stale":[{"file":"unmapped.md","kind":"unmapped","pattern":"api:GET /github/populatereleases"},{"file":"unmapped.md","kind":"unmapped","pattern":"api:GET /instagram/cache"},{"file":"unmapped.md","kind":"unmapped","pattern":"api:GET /launcher/download/setup"},{"file":"unmapped.md","kind":"unmapped","pattern":"api:GET /launcher/download/updater"},{"file":"unmapped.md","kind":"unmapped","pattern":"api:GET /launcher/version"},{"file":"unmapped.md","kind":"unmapped","pattern":"api:GET /logging/launcher"},{"file":"unmapped.md","kind":"unmapped","pattern":"api:GET /modpack/builds/{id}/cancel"},{"file":"unmapped.md","kind":"unmapped","pattern":"api:GET /modpack/builds/{id}/rebuild"},{"file":"unmapped.md","kind":"unmapped","pattern":"api:GET /mods/size"},{"file":"unmapped.md","kind":"unmapped","pattern":"api:GET /version/update"},{"file":"unmapped.md","kind":"unmapped","pattern":"api:POST /launcher/download/update"},{"file":"unmapped.md","kind":"unmapped","pattern":"api:POST /launcher/error"},{"file":"unmapped.md","kind":"unmapped","pattern":"api:POST /launcher/version"},{"file":"unmapped.md","kind":"unmapped","pattern":"hub:LauncherHub"},{"file":"unmapped.md","kind":"excluded","pattern":"api:GET /debug/500"}],"unverified":[],"unparsed":[]}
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
