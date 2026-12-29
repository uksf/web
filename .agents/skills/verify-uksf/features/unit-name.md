# Unit names

Two run-owned units share a name. The editor refuses a taken name, and it accepts a unit whose unchanged name another unit also has. An API test, named below, covers the save of an unchanged shared name.

## Sub-features

- Changing the name to one another unit already has shows "That name is already in use" and disables Submit. The drive sees no `PUT /units/{id}`.
- Opening the shared-name unit does not show that message. The exists check skips a field the user has not changed. Submit is disabled while the validators run, about 200 ms after the dialog opens, and then the form is valid.
- Submit then becomes enabled on an untouched unit that has a parent. The editor records its starting values before the unit list loads and sets the parent, so it counts the parent as a change (`add-unit-modal.component.ts`). The drive records this state and does not click Submit. A save that keeps the shared name is not driven.
- The editor makes the same check on a changed Short Name, TeamSpeak Group ID, Discord Role ID, and Callsign. The messages are "That name is already in use", "That TeamSpeak ID is already in use", "That Discord ID is already in use", and "That callsign is already in use". `GET /units/exists/{check}` compares the value with all five fields of every other unit, so a name that is another unit's short name is also refused. One probe saw each refusal with Submit disabled. The driver changes only the name.
- The React page `next:/command/units` makes the same checks on the same five fields, with the same messages (`next/src/app/pages/command-org/unit-form.ts`). Unlike the Angular editor, it keeps Save disabled on an untouched unit. The driver does not open this page. One probe on 2026-12-29 saw Save disabled on both an untouched shared-name unit and an untouched uniquely named unit, with no message. It then saw the refusal, with Save disabled, for a taken name and a taken short name. It did not change the other three fields.
- `PUT /units/{id}` checks only the name, and only against other units' names (`UpdateUnitCommandHandler.cs`). The refusals of the other four fields exist only in the editor. One probe sent a run-owned unit a short name that another run-owned unit has and got 200, then a taken name and got 400.
- `PUT /units/{id}` needs the Command or Admin permission (`UnitsController.cs`).
- The API accepts an unchanged name that another unit already has, and refuses a changed name that another unit has. `UpdateUnitCommandHandlerTests.Should_only_accept_a_name_another_unit_has_when_it_is_unchanged` asserts that. `NameUniquenessHttpTests.A_name_already_used_in_another_case_is_refused_and_nothing_is_written` asserts the refusal.

## Entry points

- `web:/command/units`
- `api:GET /units`
- `api:GET /units/tree`
- `api:GET /units/{id}`
- `api:GET /units/exists/{check}`
- `api:PUT /units/{id}`

## How to get to it

- `/command/units` after `verify-seed.cs apply`. The units are parented to an existing root. The seed does not change that root, and the units have no members, TeamSpeak group, or Discord role.

## Driving it with Playwright

`drive-unit.mjs <run> <run-id> <scripts>`

1. Apply the recorded fixtures and sign in again. Open the uniquely named unit, set its name to the shared name, and wait for "That name is already in use". Wait until the form settles: it is not pending, and its state has not changed for 600 ms. Fail if the form is valid, if Submit is enabled, or if a `PUT /units/{id}` was sent.
2. Open a shared-name unit, change nothing, and wait until the form settles. Fail if the form is invalid or the taken-name message is visible. Record whether Submit is enabled.
3. The result records `unchangedSharedNameSaved: false` and names the API test. It does not claim the UI saved the shared name.

## Data

- The three unit ids are recorded before the insert. Cleanup deletes those ids and recounts them to zero. It does not delete the parent.
