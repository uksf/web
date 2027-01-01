# Game server editor

An admin edits a stopped server that the run owns. An unchanged password stays the stored password. The edit does not start the server. The proof is the reopened dialog.

## Sub-features

- The editor loads the stored password and admin password from `GET /gameservers/{id}` before save. Changing another field and submitting sends those loaded values back through `PATCH /gameservers`. Both calls need the Admin permission.
- The seeded server is not running, has no process id, and uses a port no other `gameServers` record uses. The drive changes "Headless clients required" from 0 to 1 and does not click launch.
- A changed server name or api port that another server has shows "That name is already in use" or "That api port is already in use", and Submit is disabled. The editor checks both fields through `GET /gameservers/available?name=<value>&id=<server id>`. When that check fails, the field shows the API's error or a fallback text (`validateServer` in `add-server-modal.component.ts`). The driver does not change these fields. One probe set each field to another server's value and saw both refusals. It did not submit.
- The React page `next:/operations/servers` edits a stopped server in a form beside the list, at `?server=<id>&edit=1` (`next/src/app/pages/ops-servers/server-editor.tsx`). The driver does not open it. Run `v20270101123131-e8d3aba6a1104c6c` opened the seeded server there and saved nothing (`<run>/evidence/probe-editor/result.json`):
  - Both passwords load hidden, each with a Show button. Save is disabled until a field changes.
  - "Headless clients" offers only 1, 2, and 3. The seeded server has 0, so no option is selected, and 0 cannot be chosen again after a change.
  - In a 1280px viewport, a long server password pushes its Show button under the Admin password field, so a mouse click cannot reach it. The button could be clicked with 1, 8, 12, and 16 characters and not with 24 or with the seeded 45. At 1920px it could be clicked with the seeded password, and the keyboard works at 1280px. This is a product defect, not the contract.
- `add-server-modal.fields.spec.ts` asserts an untouched password is hydrated and saved with the edited field.

## Entry points

- `web:/operations/servers`
- `api:GET /gameservers`
- `api:GET /gameservers/{id}`
- `api:GET /gameservers/available`
- `api:PATCH /gameservers`

## How to get to it

- `/operations/servers` after `verify-seed.cs apply`. The server name is `verify-<run-id>`.

## Driving it with Playwright

`drive-server.mjs <run> <run-id> <scripts>`

1. Apply the recorded fixtures and sign in again, then open the seeded server's edit dialog and wait until both password fields show the stored values.
2. Set headless clients to 1 and submit.
3. Fail if any request URL contains `/launch`.
4. Reopen the dialog and check both passwords and the headless count. The result JSON records that the passwords matched, not their values. The Angular editor shows both passwords as plain text, so the pass and failure screenshots mask both fields.

## Data

- The server document is inserted under the recorded id before the write. Its port and api port are chosen from unused ports and are not 4200, 5500, or 47999. Cleanup deletes that id and recounts it to zero.
- Verify mode does not start a game server. This drive does not call launch, stop, or kill.
