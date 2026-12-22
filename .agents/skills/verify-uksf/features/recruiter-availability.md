# Recruiter availability

The recruitment page has an SR1 State switch. Enabling it is blocked: the API only accepts a member of the shared recruiter unit. The base API already has `PUT /recruitment/recruiters/{accountId}/sr1-enabled`. The block is the same there. The base page was not driven.

## Sub-features

- The switch sends `PUT /recruitment/recruiters/{accountId}/sr1-enabled` with only `{ sr1Enabled }`. It is not the profile "Taking applications" checkbox, which submits the whole settings form.
- The route guard accepts the recruiter permission. An admin Member has that permission without being in the recruiter unit. The API checks unit membership separately and rejects the write otherwise.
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
