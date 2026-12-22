# Unit names

Two run-owned units share a name. The editor refuses a taken name. It also refuses to save the shared name unchanged, because Submit stays disabled when nothing changed. The base API already has `GET /units/exists/{check}`. The base page was not driven. The unchanged-name acceptance is the head API test named below.

## Sub-features

- Changing the name to one another unit already has shows "That name is already in use" and sends no `PUT /units/{id}`.
- Opening the shared-name unit does not show that message. The exists check skips a field the user has not changed. Submit stays disabled because nothing changed, so the unchanged name still cannot be saved through this UI.
- The API accepts an unchanged name that another unit already has, and refuses a changed name that another unit has. `UpdateUnitCommandHandlerTests.Should_only_accept_a_name_another_unit_has_when_it_is_unchanged` asserts that. `NameUniquenessHttpTests.A_name_already_used_in_another_case_is_refused_and_nothing_is_written` asserts the refusal.

## Entry points

- `web:/command/units`
- `api:GET /units/tree`
- `api:GET /units/{id}`
- `api:GET /units/exists/{check}`
- `api:PUT /units/{id}`

## How to get to it

- `/command/units` after `verify-seed.cs apply`. The units are parented to an existing root. The seed does not change that root, and the units have no members, TeamSpeak group, or Discord role.

## Driving it with Playwright

`drive-unit.mjs <run> <run-id> <scripts>`

1. Apply the recorded fixtures and sign in again. Open the uniquely named unit, set its name to the shared name, and wait for "That name is already in use". Fail if a `PUT /units` was sent.
2. Open a shared-name unit. Record whether the taken-name message is visible. Fail if Submit is enabled.
3. The result records `unchangedSharedNameSaved: false` and names the API test. It does not claim the UI saved the shared name.

## Data

- The three unit ids are recorded before the insert. Cleanup deletes those ids and recounts them to zero. It does not delete the parent.
