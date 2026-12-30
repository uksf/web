# Modpack build log

A finished development build shows its steps in order. An older live update is not driven, because the drive starts no build. The component tests assert the older-update rule.

## Sub-features

- The dev builds page loads `GET /modpack/builds` and the selected build from `GET /modpack/builds/{id}`. The seeded build is finished, not running, and its steps are `verify-step-1` then `verify-step-2`.
- Incoming `ReceiveBuildStep` updates are applied by step index. Once a positive revision is known, an unrevisioned update or a lower revision is ignored. The drive clicks no build control, so no step is published and it cannot produce an older update. Verify mode does not start the queued builds that a normal API start runs (`StartIntegrations` in `StartServices.cs`). A build that a user queues with New build or Rebuild still runs (`BuildQueueService.cs`), so never click them in a verify run.
- `modpack-builds-steps.component.spec.ts` `keeps 2/10 when an older same-length inline update arrives` and `keeps revision 7 when the reconnect snapshot is an older step` assert that rule.

## Entry points

- `web:/modpack/builds-dev`
- `api:GET /modpack/builds`
- `api:GET /modpack/builds/{id}`

## How to get to it

- `/modpack/builds-dev?build=<id>&log=true` after `verify-seed.cs apply`. The build environment is Development, so it appears on the dev builds list.

## Driving it with Playwright

`drive-build.mjs <run> <run-id> <scripts>`

1. Apply the recorded fixtures, sign in again, and open the seeded build with the log query.
2. Wait for both step names and fail if step 2 appears before step 1 in the page text.
3. The result records `olderUpdateNotDriven: true` and names the component tests. It does not claim a live hub update was observed.

## Data

- The build id is recorded before the insert. Cleanup deletes that id and recounts it to zero. The drive does not click New build, Rebuild, or Cancel.
