# Recruiter availability

The recruitment page has an SR1 State card with an Enable or Disable button. Enabling it is blocked: the API only accepts a member of the shared recruiter unit.

## Sub-features

- The button sends `PUT /recruitment/recruiters/{accountId}/sr1-enabled` with only `{ sr1Enabled }`. It is not the profile "Taking applications" checkbox, which submits the whole settings form.
- The route guard accepts the recruiter permission. An admin Member has that permission without being in the recruiter unit. The API checks unit membership separately and rejects the write otherwise.
- The SR1 Activity table shows an On or Off checkbox for each recruiter to an account with `RECRUITER_LEAD`, which an admin has (`recruitment-page.component.html`). Each checkbox sends the same `PUT` for that real recruiter, and the API accepts it. Never click one in a verify run.
- Adding the run account to the recruiter unit would change a shared record. The drive does not click Enable or Disable.
- `recruiter-availability.spec.ts` asserts the client sends only the availability field. `RecruitmentSr1AvailabilityTests` asserts the API rejects a caller who is not a recruiter and does not change another recruiter's settings.

## Entry points

- `web:/recruitment`
- `api:PUT /recruitment/recruiters/{accountId}/sr1-enabled`

## How to get to it

- `/recruitment` after `verify-seed.cs apply`.

## Driving it with Playwright

`drive-availability.mjs <run> <run-id> <scripts>`

1. Sign in, apply the recorded fixtures, and sign in again so the token matches the promoted member.
2. Open recruitment and wait for SR1 State and the Enable or Disable button.
3. Do not click it. Fail if the page already called `/sr1-enabled`.
4. The result is `blocked: true`.

## Data

- No availability write. No change to the recruiter unit.
