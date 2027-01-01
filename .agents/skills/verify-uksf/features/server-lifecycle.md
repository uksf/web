# Game server lifecycle

An admin watches each game server's process, phase, save, session, and telemetry producers on the React site. The page follows the game's lifecycle reports without a reload.

## Sub-features

- The page lists every server that `GET /gameservers/lifecycle` returns, in that order. With an empty reply it shows "No servers".
- When the first load fails, the page shows "Lifecycle did not load" with the API's error text and a "Try again" button. When a later refresh fails, it keeps the last rows and shows "Failed to load lifecycle" above them. Run `v20270101123131-e8d3aba6a1104c6c` saw these states and the empty one by answering the request in the browser (`<run>/evidence/probe-editor/result.json`). The driver does not reach them.
- From 1280px the page is a table, and a click on a row opens or closes it. Below 1280px each server is a card, and a card does not open.
- An open row shows Run, Phase history, and Producers. It adds Departed for producers that left, and "Uploads, not reported present" for uploads that no reported producer owns. Run and Phase history show "not reported" when the server has none. A card shows no run, phase history, or departed producer. A closed row and a card show uploads that no reported producer owns only for a server with a process and no reported run.
- A server with a process, no reported run, and no telemetry uploads shows "Producers not reported by this modpack" and "Run and phase history: not reported" in a closed row. An open row shows "not reported" under Producers. A card shows "Producers: not reported".
- The same server with telemetry uploads shows "Producers not reported by this modpack. Uploads, not reported present:", the upload rows, and "Run and phase history: not reported" in a closed row. An open row shows "not reported" under Producers and lists the uploads under "Uploads, not reported present". A card shows only the upload rows.
- [game-server-mission-events.md](game-server-mission-events.md) lists what each layout shows for the session.
- A lifecycle report that changes the stored report reaches the page through `ReceiveLifecycleChanged` on the servers hub. A move of the API's stop phase reaches it through `ReceiveServerUpdate`. The page also refetches on `ReceiveServersUpdate`. The page refetches about 1 second after a push, or later when a fetch is already running. It also polls every 10 seconds.
- The API derives the stop from the run's whole stored report, on each lifecycle report with a `run` and a `seq` above 0, also when that report changes nothing (`GameServerEventHandler.Lifecycle.cs`). The exception is a report that names a different run at or before the stored run's time: the API ignores it. Example: in run `v20261225212119-b2886aa63c38a331` a `lifecycle_goal` with `X-Enqueued-At` before the process start left the stop unset, and the same report sent again with a current time set it to `ending` and pushed only `ReceiveServerUpdate`. It derives nothing until the report's goal is `shutdown` or a stored phase has the goal `shutdown`. Then the first match wins:
  1. A stored phase `close`: `stopping`.
  2. A participant `persistence` in phase `shutdown` with result `done` or `failed`, or with result `working` and detail `submitted`: `delivering`.
  3. A stored phase `shutdown`: `saving`.
  4. Otherwise: `ending`.
- The API applies the derived stop only to a configured server with a tracked process or a launch in progress. It ignores a report sent before that process started, and a stop never moves back or restarts its current phase (`AdvanceStopPhaseAsync`).
- During a stop, the page shows whichever moved last: the game's reported phase or the API's stop phase. The reported phase wins a tie (`latestMove` in `lifecycle-model.ts`). The API's `delivering` reads "delivering save".
- In a shutdown, a `persistence` participant in phase `shutdown` with result `done` or `failed` also writes the last save of a configured server. The outcome is its `detail`, or `none` when the detail is empty. The API skips the write while the server's last save already names that run. The page shows no participant list.
- A stop with a request time shows "Stop requested <time>" in both layouts. A stop whose phase has not moved for 3 minutes is marked "Stuck" in both layouts. Only the table adds "phase has not moved for <age>", and only next to "Stop requested". The 3 minutes is a rule of the page (`stuckAfterMs` in `lifecycle-model.ts`), not of the API.

## Entry points

- `next:/admin/lifecycle`
- `api:GET /gameservers/lifecycle`
- `game:lifecycle_goal`
- `game:lifecycle_phase`
- `game:lifecycle_producer`
- `game:lifecycle_participant`

## How to get to it

- Sign in to the React app as an admin, then open Admin, Lifecycle.

## Driving it with Playwright

`drive-lifecycle.mjs <run> <run-id> <scripts>`

Install the React app's packages first: `cd next && bun install --frozen-lockfile`. The driver builds the React app in development mode, so that it calls the run's API, and the browser context answers `http://localhost:4300`, an origin that the API's development CORS list allows, from that build. Nothing listens on port 4300.

1. Apply the fixtures, give the seeded server a process, and sign in to the React app with the run account.
2. Compare the listed names with the API reply.
3. Post `lifecycle_goal`, `lifecycle_phase`, and `lifecycle_producer`, as one batch straight after a lifecycle reply. The page must show the phase and the producer within 5 seconds of that reply, and that time includes the posts. Each reply restarts the page's 10-second poll timer, so a poll cannot show the change that early.
4. Post the shutdown goal and the ending phase as a second batch with the same limit for the ending phase and "Stop requested". Open the row, and check the run and phase history.
5. Check that "Stuck" is not shown straight after the stop. Then wait for it, and refuse one that shows less than 175 seconds after the stop. Capture the phone card.
6. Post a `lifecycle_participant` for `persistence` with result `done` and detail `delivered`, with the same 5-second limit. The row must show "delivering save" and the last save `delivered`, and "Stuck" must go. This comes last because the new phase restarts the 3 minutes, so "Stuck" could not be seen first.

## Data

- `verify-seed.cs ... running` sets process id 2147483647, a start time, and `status.running` on the seeded server only. macOS and Linux never issue that process id. It refuses when a lifecycle report already exists for the server's api port, or when the seeded server is not at that port. Nothing in the drive calls launch, stop, or kill.
- The reports upsert one `gameServerLifecycleReports` record under the seeded api port, with run `lifecycle-<run-id>`. Cleanup deletes and recounts by that run, so it never removes another run's report.
- Not driven: telemetry uploads, a failed save, the `saving` and `stopping` phases, sessions, headless clients, and a departed producer. `next/test/app/admin/lifecycle.spec.ts` covers how the page shows them.
