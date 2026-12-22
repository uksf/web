# Game server lifecycle

An admin watches each game server's process, phase, save, session, and telemetry producers on the React site. The page follows the game's lifecycle reports without a reload.

## Sub-features

- The page lists every server that `GET /gameservers/lifecycle` returns, in that order.
- A running server with no report shows "Producers not reported by this modpack".
- A lifecycle report reaches the page through `ReceiveLifecycleChanged` on the servers hub, before the next 10-second poll.
- A stop shows "Stop requested". A stop whose phase has not moved for 3 minutes is marked "Stuck". The 3 minutes is a rule of the page (`stuckAfterMs` in `lifecycle-model.ts`), not of the API.
- An open row shows the run and the phase history. Below 1280px each server is a card.

## Entry points

- `next:/admin/lifecycle`
- `api:GET /gameservers/lifecycle`
- `game:lifecycle_goal`
- `game:lifecycle_phase`
- `game:lifecycle_producer`

## How to get to it

- Sign in to the React app as an admin, then open Admin, Lifecycle.

## Driving it with Playwright

`drive-lifecycle.mjs <run> <run-id> <scripts>`

Install the React app's packages first: `cd next && bun install --frozen-lockfile`. The driver starts its own React dev server on port 4300, which the API's development CORS list allows, and stops it at the end.

1. Apply the fixtures, give the seeded server a process, and sign in to the React app with the run account.
2. Compare the listed names with the API reply.
3. Post `lifecycle_goal`, `lifecycle_phase`, and `lifecycle_producer`, each batch straight after a poll. The page must show the change within 5 seconds, which the 10-second poll cannot do.
4. Post `shutdown_ending`, open the row, and check the run and phase history.
5. Wait for "Stuck", which takes 3 minutes, and check that it was not shown earlier.

## Data

- `verify-seed.cs ... running` sets process id 999999, a start time, and `status.running` on the seeded server only. macOS never issues that process id. It refuses when a lifecycle report already exists for the server's api port, or when the seeded server is not at that port. Nothing in the drive calls launch, stop, or kill.
- The reports upsert one `gameServerLifecycleReports` record under the seeded api port, with run `lifecycle-<run-id>`. Cleanup deletes and recounts by that run, so it never removes another run's report.
- Not driven: telemetry uploads, saves, sessions, headless clients, and a departed producer. `next/test/app/admin/lifecycle.spec.ts` covers how the page shows them.
