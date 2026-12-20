# Verification transcript

Generated 2026-12-20T11:08:11Z on Arc by the verify-uksf maintainer pass, from the web worktree root. Each `$` line is the exact command the script ran through `eval`, followed by its output and exit status. The variables are:

- `A`: the uksf/api checkout.
- `CHK`: `~/.pi/agent/skills/maintain-verification-skill/scripts/surface-check.mjs`, the checker that SKILL.md names under Entry-point coverage.
- `O`: a scratch folder for this run's output.
- `S`: `.agents/skills/verify-uksf/scripts`. `F`: `.agents/skills/verify-uksf/features`.

```text
## Web revisions
$ git rev-parse origin/main
f0ca3102ba9855957d6ed41a78258183a9c58cee
[exit 0]

$ git merge-base HEAD origin/main
f0ca3102ba9855957d6ed41a78258183a9c58cee
[exit 0]

$ git diff --stat $(git merge-base HEAD origin/main) -- . ':(exclude).agents'
[exit 0]

$ git diff --stat $(git merge-base HEAD origin/main) -- $S
[exit 0]

## API revision
$ git -C "$A" rev-parse origin/main
21adc76c06a01a568f07858da436bf8db2e1c80c
[exit 0]

$ git -C "$A" diff --stat f09f386d origin/main -- UKSF.Api.ArmaServer/Controllers
 .../Controllers/AccountDeploymentsController.cs    | 70 +++++++++++++++++++
 .../Controllers/CampaignMissionsController.cs      |  3 +
 .../Controllers/DevRunController.cs                |  3 +-
 .../Controllers/DevRunInternalController.cs        | 12 +++-
 .../Controllers/GameServerEventsController.cs      | 80 +++++++++++++++++++++-
 .../Controllers/GameServerLifecycleController.cs   | 13 ++++
 .../Controllers/GameServersController.cs           | 39 ++++++-----
 .../Controllers/LocalhostOnlyAttribute.cs          |  5 --
 .../Controllers/MissionAoController.cs             | 28 ++++++++
 .../Controllers/MissionFileAoController.cs         | 13 ++++
 .../Controllers/MissionsController.cs              |  9 ++-
 .../Controllers/ResourcesController.cs             | 21 +++++-
 .../Controllers/TelemetryController.cs             | 54 +++++++++++++++
 .../Controllers/TelemetryStatisticsController.cs   | 18 +++++
 14 files changed, 337 insertions(+), 31 deletions(-)
[exit 0]

## Surface reader against API origin/main
$ node $S/surface.mjs --api-repo "$A" --api-ref origin/main > "$O/surface.txt"
[exit 0]

$ wc -l < "$O/surface.txt"
508
[exit 0]

$ grep -cE '^api:' "$O/surface.txt"
303
[exit 0]

## Checker on the candidate feature files
$ node "$CHK" $F < "$O/surface.txt"
{"total":508,"mapped":33,"unmapped":471,"excluded":4,"unclaimed":[],"stale":[],"unverified":[],"unparsed":[]}
[exit 0]

## Checker on the base feature files
$ git archive $(git merge-base HEAD origin/main) $F | tar -x -C "$O/base"
[exit 0]

$ node "$CHK" "$O/base/$F" < "$O/surface.txt"
{"total":508,"mapped":33,"unmapped":466,"excluded":4,"unclaimed":["api:GET /gameservers/lifecycle","api:GET /telemetry/statistics","game:lifecycle_goal","game:lifecycle_phase","game:lifecycle_producer"],"stale":[],"unverified":[],"unparsed":[]}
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
