# Game-server mission events

The UKSF Arma extension reports what happens on a game server. The API records each mission as a mission session that the stats tooling reads.

## Sub-features

- `mission_started` with `sessionId`, `mission`, and `map`: creates or updates the `missionSessions` record and sets `missionStarted`. When `X-Api-Port` matches a configured game server, `GameServerProcessManager.Sessions.cs` sets that server's `CurrentMissionSessionId` to the session. `mission_ended` clears it only when it names the same session; otherwise the current id stays (`GameServerProcessManager.Sessions.cs`, `RecordMissionSessionAsync`, which `HandleMissionLifecycleEvent` in `GameServerEventHandler.Sessions.cs` calls).
- `player_connected` with `sessionId`, `uid`, and `name`, and `player_disconnected` with `sessionId` and `uid`: add and close a `playerPresence` entry.
- `mission_ended` with `sessionId` and `duration`: sets `missionEnded` and `durationSeconds`.
- A `mission_started` for a session that already has `missionEnded` is ignored: it answers 202, changes nothing, and logs `Ignoring mission_started for session '<id>': it already ended or predates the server process` (in `<run>/api.log` the quotes appear as `\u0027`). Run `v20261019175000-850fa629e0596187` replayed it by hand after the drive, with evidence in `<run>/evidence/mission-restart/result.json`. On a configured game server it is also ignored when its `X-Enqueued-At` predates the server process. A `mission_started` without `mission` or `map` creates or updates no `missionSessions` record, but on a configured game server it can still become the server's `CurrentMissionSessionId` (`GameServerEventHandler.Sessions.cs`, `GameServerProcessManager.Sessions.cs`, `RecordMissionSessionAsync`). The drive posts each session once, so it does not reach these paths. On the drive's unconfigured port 47999, the ended-session path and the missing `mission` or `map` path are reachable, and only the ended-session path has been replayed. The `X-Enqueued-At` and `CurrentMissionSessionId` paths need a configured game server.
- `mission_ended`, `persistence_save`, and `shutdown_*` are handled before the answer (`GameServerEventsController.cs`). Success answers 200. A handling failure answers 503 so the extension retries. A persistence slot conflict (`PersistenceSlotConflictException`) answers 409 (`GameServerEventsController.cs`). A rejected `persistence_save` answers 200, or 422 when the request carries `X-Uksf-Protocol: 2` or `3`. A `persistence_save` with `X-Uksf-Protocol: 3` is a save receipt: it needs `X-Save-Id` and an `X-Save-Sha256` that matches the body's SHA-256, and answers 422 when either is missing or the hash does not match, before any handler runs. Every other well-formed event answers 202 and is handled in the background. Before any event type is read, an empty body or a missing `X-Api-Port` answers 400. A body that `SqfNotationParser` rejects with `FormatException`, and a parsed array that is not a `[type, data]` pair, go to the same reject as a rejected `persistence_save` and log an error. With no protocol header that reject answers 200 with an empty body. With `X-Uksf-Protocol: 2` or `3` it answers 422 with the reason as the body. The API test `ReceiveEvent_MalformedSqfFromAcknowledgingExtension_Returns422` posts the truncated body `["persistence_save",[["key","k"]` with `X-Uksf-Protocol: 2` and expects 422. Run `v20261217191132-98ef67d874931063` posted each body below with no protocol header, with `X-Uksf-Protocol: 2`, and with `3`, after the drive. The words `not sqf` and the unclosed string `["mission_started` answered 200 with an empty body, then 422 and 422 with the body `malformed SQF body`. The one-element array `["only_one"]` answered 200 with an empty body, then 422 and 422 with the body `expected [type, data] envelope`. The bodies `[[[` and `["a",[` did not take the reject: they answered 500 with the body `{"detailCode":0,"error":"Index was outside the bounds of the array.","statusCode":500}` under all three. This 500 is a product defect, not the contract. Both bodies end on a `[`, and `ParseArray` in `SqfNotationParser.cs` reads the character after a `[` with no end check, so it throws `IndexOutOfRangeException`, which the controller does not catch. No other truncated body was posted live. The codes, each request body, and each response are in `<run>/evidence/probes/status-codes.tsv` and `<run>/evidence/probes/req/`. The run's mission session was the same before and after these posts (`<run>/evidence/probes/mission-before.json` and `mission-after.json`). Run `v20261209120447-af85c1c6be4a2167` posted the protocol 2 and no-protocol cases by hand after the drive, with the codes in `<run>/evidence/mission-status-codes/status-codes.tsv`. Run `v20261213110746-059a3ecf07fd5958` posted the protocol 3 cases, a receipt with no save headers, a receipt with a wrong hash, and a `persistence_save` without `data` (422 with protocol 2, 200 without), with the codes and response bodies in `<run>/evidence/mission-status-codes-p3/`. An API before `03f7cf80` also queues `mission_ended` and answers 202, so the mission drive fails on it and names that cause.
- Other event types: `server_status`, `shutdown_*`, `mission_stats`, `performance`, `persistence_save`, and the NPC events `npc_register`, `npc_turn`, `npc_utterance`, and `npc_ack`.

## Entry points

- `api:POST /gameservers/events`
- `game:mission_started`
- `game:player_connected`
- `game:player_disconnected`
- `game:mission_ended`


## How to get to it

- The Arma extension on a game server posts each event to `POST /gameservers/events` on the same host. No user drives it, and no API read endpoint exposes mission sessions. The arma-mission-stats tooling reads them from Mongo.

## Driving it with HTTP replay

1. Start a listener on `127.0.0.1:47999` that records every request. It stands in for the game, which receives API commands at `POST http://127.0.0.1:<X-Api-Port>/command`.
2. Check that no `gameServers` record uses port 47999 (`verify-data gameserver-port 47999`), then post each event with header `X-Api-Port: 47999`. `mission_ended` must answer 200. The other three posts must answer 202.
   `["mission_started",[["sessionId","verify-<run-id>"],["mission","verify_mission"],["map","VR"]]]`
3. Poll `verify-data mission verify-<run-id>` until `missionStarted` is set. Then post `player_connected` with a dummy Steam id and the name Verify Agent, and poll until its presence entry has `connected`.
4. Post `player_disconnected` and poll until that entry has `disconnected`. Post `mission_ended` with `duration` 42 and poll until `missionEnded` is set and `durationSeconds` is 42.
5. Wait ten seconds and check the listener. A mission with no NPCs pushes no commands. The window covers only the time from `mission_started` to ten seconds after the end is visible.

Evidence: every posted body and its HTTP status, the four session states that satisfied the `started`, `joined`, `left` and `ended` steps, the lookup errors, and the commands the listener received, in `<run>/evidence/mission/result.json`. A run that fails a check after all four steps keeps the four states and sets `pass` to false. A run that throws before the end keeps no session states, and records the error text with the other fields.

## Gotchas

- The endpoint is loopback-only. Post to `127.0.0.1`, not the machine's network address.
- SQF strings double their quotes. Numbers are bare.
- `durationSeconds` reads back as the string `42` from `verify-data`.
- Each event handler finds the session with `FindFirst`, which filters in Mongo through the `sessionId` index. Against the remote `devLocal`, an event shows in Mongo within a few seconds, usually in under one. The driver still waits up to 180 seconds per step and records `secondsUntilVisible`.
- A Go tool on iultron (`Go-http-client/1.1`, probably moshi-hook port discovery) sometimes sends `GET /` to a new local listener within seconds of it opening, and most runs see none. Example: on 2026-10-11 one run recorded two, about 5 seconds after `mission_started`. Only `POST /command` is a game command. The driver records other requests separately as `otherListenerRequests`.
- NPC events need a mission with registered NPCs, and NPC broker features that are off in `devLocal`. They are not mapped yet.
