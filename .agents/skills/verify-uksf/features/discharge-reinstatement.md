# Discharge reinstatement

Personnel can open a discharge and see Reinstate. The live submit is blocked: it writes shared state. On the base the reinstate route is `GET /discharges/reinstate/{id}`, not POST. The base drive also lists the discharge and does not click Reinstate.

## Sub-features

- The discharges page lists the run's discharge and shows Reinstate when the account has the personnel permission and the discharge is not already reinstated.
- `POST /discharges/reinstate/{id}` updates the discharge collection and the account, assigns the member to the shared Basic Training unit, and writes notifications for other personnel. The drive does not click Reinstate.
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
2. Open the discharges page and wait for the seeded discharge name and the Reinstate button.
3. Do not click it. Fail if the page already posted `/discharges/reinstate`.
4. The result is `blocked: true`. That is the safety block, not a successful reinstatement.

## Data

- The discharge is inserted by `verify-seed.cs` under the id recorded in `<run>/fixture-writes.json` before the write. Its name is `Verify <run-id>`. Cleanup deletes that id and recounts it to zero.
- The drive does not change the Basic Training unit or any other personnel account.
