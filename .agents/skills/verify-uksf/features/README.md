# UKSF feature map

This map lists what a user or the game does with UKSF, how they reach it, and how to drive it. It is the source for verification: a proof that drives one entry point is incomplete when a feature file lists others.

## Baseline

- A run started with `scripts/uksf-verify.sh up` and a doctor that reports `healthy`.
- Shared `devLocal` data: real units, ranks, and accounts, read as-is.
- Run data: the account `verify+<run-id>@uksf-verify.invalid` (password `Verify-<run-id>-pw`, name Verify Agent, display name `Agent.V`, `Cdt.Agent.V` after the Details submit), the application funnel events with `visitorId` `verify-<run-id>`, the application's comment threads and notifications by recorded id, and the mission session `verify-<run-id>`. `down` removes them all.

Surface check on 2026-12-21: web base `65af7d24` (origin/main and the merge base) with API origin/main `5186c46e`. `surface.mjs` listed 494 ids. `surface-check.mjs` exited 0 on this branch's feature files with 0 unclaimed, stale, or unparsed ids. On the base's feature files it exited 1 with 1 unclaimed id, `api:POST /version/update`, and 15 stale claims: the launcher endpoints and `hub:LauncherHub` (API `09ea07b2`), `api:GET /github/populatereleases`, `api:GET /instagram/cache`, `api:GET /mods/size`, `api:GET /debug/500`, the `GET` forms of `/modpack/builds/{id}/cancel` and `/rebuild`, and `api:GET /version/update`, which API `99e42224` made a `POST` for admins. `unmapped.md` now claims `api:POST /version/update` and drops the stale ids. The table tests passed: `surface-lib.test.mjs` 7 of 7, `surface-api.test.mjs` 4 of 4, `pin-api-sdk.test.mjs` 9 of 9, and `verify-lib.test.mjs` 5 of 5. The scripts did not change from the base. The commands and their output are in [../verification-transcript.md](../verification-transcript.md). A maintainer pass replaces that file with its own run.

Last clean pass: web `4bbf2e8e` with API `f09f386d`, 2026-12-09. Not exercised live: the Teamspeak stored-true path, `down` exiting 7 after a failed submit, a passkey saved by the automatic attempt (`POST /passkeys`), the `comms_linked` event, the `mission_started` paths without `mission` or `map` or on a configured game server, the 409 answer to a persistence slot conflict, and the `lastSaveReport` that `mission_ended` writes on a configured game server.

## Driving conventions

- Web: Playwright with Google Chrome headless, viewport 1280 by 900, from the web checkout root. Prefer `autocomplete` attributes, label text, and component tags (`app-button`, `app-header-bar`) over coordinates.
- Game: HTTP replay to `POST http://127.0.0.1:5500/gameservers/events` with the extension's wire format: an SQF `str()` array `["<type>",[["key",value],...]]`, header `X-Api-Port` (the game listener port), and header `X-Enqueued-At`. The endpoint accepts loopback callers only.
- Web runs set localStorage `uksf_visitor_id` to `verify-<run-id>` before the page loads, so the application funnel events the app posts belong to the run.
- Data checks: `dotnet run --disable-build-servers .agents/skills/verify-uksf/scripts/verify-data.cs -- <run>/settings.json account <email> [<account-id>]`, `application <account-id> <email>`, `funnel <run-id>`, `mission <session-id>`, or `gameserver-port <port>`.

## Proof rules

- Drive the user path. Capture each step and the state it produced.
- Check the side effect in `devLocal` next to the visible result.
- Save evidence under the driver's folder in `<run>/evidence/` (`signup`, `application-details`, `mission`) and quote the path.

## Features

- [application-signup.md](application-signup.md): a new recruit creates an account, confirms the email, and reaches the Communications step. Driver: `drive-signup.mjs`.
- [application-details.md](application-details.md): the applicant fills the Details step and submits the application. Driver: `drive-signup.mjs --details`.
- [sign-in.md](sign-in.md): an existing account signs in with email and password. Driver: `drive-signup.mjs`, after the sign-up.
- [game-server-mission-events.md](game-server-mission-events.md): the Arma extension reports a mission start, player presence, and mission end. Driver: `drive-mission.mjs`.

## Known local failures

- The home page's picture endpoint (`GET /instagram`) reads the folder named by the `INSTAGRAM_LOCAL_CACHE` variable (`InstagramService.cs` in `UKSF.Api.Integrations.Instagram`). When that folder does not exist on the host, it answers 200 with `[]`. Run `v20261221192054-c38c3c51dad788fd` on Arc got `200 []` and its `api.log` had no error line that names Instagram (`<run>/evidence/surface-probes/probes.txt`). It does not affect the mapped features.

## Not yet mapped

[unmapped.md](unmapped.md) lists every entry point that no feature file maps yet, by exact id. In words: passkey sign-up and sign-in, the real Communications step (Teamspeak, Steam, and Discord linking), editing a submitted application, recruitment review, the personnel roster, units, operations and campaigns, documents, modpack builds, admin pages including the resource monitor and the game server lifecycle page, telemetry uploads and statistics, SignalR hubs, NPC events and the commands the API pushes to the game, persistence saves, server status, shutdown events, game server lifecycle reports, and mission stats events.

The React app in `next/` is a separate site with its own build and deploy (`.github/workflows/deploy-next.yml`). This skill does not start it, and no feature file maps it. `scripts/surface.mjs` lists its routes as `next:` ids, and `unmapped.md` claims each one. Its pages include the profile training ladder at `next:/profile`, where a held qualification's step carries the label `<label>: held`. The label is the training's trimmed short name when it has one, else its name: the fixture's `Medical 2` shows as `Med 2: held`. On a 375×812 viewport, the `Med 2: held` step's held marker has its bottom edge at or above the step's bottom edge. The test checks only that bottom edge, not the whole marker. These statements come from source (`next/src/app/pages/profile/profile-training.tsx`) and the `next/` Playwright spec `next/test/app/profile/profile-parts.spec.ts`. This skill has not driven it.
