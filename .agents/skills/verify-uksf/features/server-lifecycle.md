# Game server lifecycle

An admin watches each game server's process, phase, save, session, and telemetry producers on the React site. The page follows the game's lifecycle reports without a reload.

## Sub-features

- The page lists every server that `GET /gameservers/lifecycle` returns, in that order.
- From 1280px the page is a table, and a click on a row opens or closes it. Below 1280px each server is a card, and a card does not open.
- An open row shows Run, Phase history, and Producers. It adds Departed for producers that left, and "Uploads, not reported present" for uploads that no reported producer owns. Run and Phase history show "not reported" when the server has none. A card shows no run, phase history, or departed producer. A closed row and a card show uploads that no reported producer owns only for a server with a process and no reported run.
- A server with a process, no reported run, and no telemetry uploads shows "Producers not reported by this modpack" and "Run and phase history: not reported" in a closed row. An open row shows "not reported" under Producers. A card shows "Producers: not reported".
- The same server with telemetry uploads shows "Producers not reported by this modpack. Uploads, not reported present:", the upload rows, and "Run and phase history: not reported" in a closed row. An open row shows "not reported" under Producers and lists the uploads under "Uploads, not reported present". A card shows only the upload rows.
- [game-server-mission-events.md](game-server-mission-events.md) lists what each layout shows for the session.
- A lifecycle report reaches the page through `ReceiveLifecycleChanged` on the servers hub. The page refetches about 1 second after a push, or later when a fetch is already running. It also polls every 10 seconds.
- A stop with a request time shows "Stop requested <time>" in both layouts. A stop whose phase has not moved for 3 minutes is marked "Stuck" in both layouts. Only the table adds "phase has not moved for <age>", and only next to "Stop requested". The 3 minutes is a rule of the page (`stuckAfterMs` in `lifecycle-model.ts`), not of the API.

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
3. Post `lifecycle_goal`, `lifecycle_phase`, and `lifecycle_producer`, as one batch straight after a lifecycle reply. The page must show the phase and the producer within 5 seconds of that reply, and that time includes the posts. Each reply restarts the page's 10-second poll timer, so a poll cannot show the change that early.
4. Post the shutdown goal, the ending phase, and `shutdown_ending` as a second batch with the same limit for the ending phase and "Stop requested". Open the row, and check the run and phase history.
5. Wait for "Stuck", which takes 3 minutes, and check that it was not shown earlier.

## Data

- `verify-seed.cs ... running` sets process id 2147483647, a start time, and `status.running` on the seeded server only. macOS and Linux never issue that process id. It refuses when a lifecycle report already exists for the server's api port, or when the seeded server is not at that port. Nothing in the drive calls launch, stop, or kill.
- The reports upsert one `gameServerLifecycleReports` record under the seeded api port, with run `lifecycle-<run-id>`. Cleanup deletes and recounts by that run, so it never removes another run's report.
- Not driven: telemetry uploads, saves, sessions, headless clients, and a departed producer. `next/test/app/admin/lifecycle.spec.ts` covers how the page shows them.
