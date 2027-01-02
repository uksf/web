# Discharge reinstatement

A Member who can open the discharges page and has the personnel permission sees Reinstate. The live submit is blocked: it writes shared state. The write is `POST /discharges/reinstate/{id}`. A GET on that path from an account with the personnel permission answers 405.

## Sub-features

- The discharges page lists the run's discharge and shows a button that depends on the account's permission and the number of discharges in the collection (`personnel-discharges.component.html`). An account with the personnel permission sees Reinstate for fewer than 3 discharges. That button is disabled when the member is already reinstated or a reinstatement request exists. For 3 or more discharges the same account sees Request Reinstate when no reinstatement request exists, and neither button when one exists. An account without the personnel permission sees Request Reinstate, or no button when a request exists. Request Reinstate is disabled when the member is already reinstated. Both buttons are also disabled while an action on that collection is pending. The drive covers only the first case, with one seeded discharge. It checks that Reinstate is visible, not that it is enabled.
- The Angular route requires the `DISCHARGES` permission (`src/app/features/personnel/personnel.routes.ts`). The app gives it to the token roles `NCO` and `RECRUITER`, and not to `PERSONNEL` (`src/app/core/services/permissions.ts`). An admin's token has all three roles. A Member whose only role is `PERSONNEL` goes to `/home` and sees no discharge. The React app gives `DISCHARGES` to `PERSONNEL` too (`next/src/core/permissions.ts`). Run `v20270102123004-25a7029b2f53dace` replaced the roles in the browser's copy of the token and kept the real token on the API calls. In the Angular app, `PERSONNEL` alone went to `/home`, `RECRUITER` alone saw Request Reinstate, and both together saw Reinstate (`<run>/evidence/probe-perm/result.json`). The React route was read in source, not driven with these roles.
- `POST /discharges/reinstate/{id}` updates the discharge collection and the account, assigns the member to the shared Basic Training unit, and writes notifications for other personnel. The drive does not click Reinstate.
- The React page `next:/personnel/discharges` has the same two actions in an open discharge row (`next/src/app/pages/personnel/discharge-rows.tsx`), labelled Reinstate and Request reinstate. An account with the personnel permission sees Reinstate for fewer than 3 discharges, disabled when the member is already reinstated, a request exists, or an action is pending. The driver does not open this page. One probe on 2026-12-29 saw Reinstate enabled there for the seeded discharge and did not click it.
- `discharges.service.spec.ts` `reinstateDischarge calls correct endpoint` asserts the request the button would send.

## Entry points

- `web:/personnel/discharges`
- `api:GET /discharges`
- `api:POST /discharges/reinstate/{id}`

## How to get to it

- `/personnel/discharges` after `verify-seed.cs apply`. The run account is a Member with `admin` true, which grants the personnel permission without adding it to a shared unit.

## Driving it with Playwright

`drive-reinstatement.mjs <run> <run-id> <scripts>`

1. Sign in, or sign up if this drive is first. Apply the recorded fixtures, then sign in again so the token matches the promoted member.
2. Open the discharges page and wait for the seeded discharge name. In that discharge's card, wait for the button named exactly Reinstate. Request Reinstate does not count.
3. Do not click it. Fail if the page already posted `/discharges/reinstate`.
4. The result is `blocked: true`. That is the safety block, not a successful reinstatement.

## Data

- The discharge is inserted by `verify-seed.cs` under the id recorded in `<run>/fixture-writes.json` before the write. Its name is `Verify <run-id>`. Cleanup deletes that id and recounts it to zero.
- The drive does not change the Basic Training unit or any other personnel account.
