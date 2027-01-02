# Recruiter availability

The recruitment page has an SR1 State card with an Enable or Disable button. Enabling it is blocked: the API only accepts a member of the shared recruiter unit.

## Sub-features

- The button sends `PUT /recruitment/recruiters/{accountId}/sr1-enabled` with only `{ sr1Enabled }`. It is not the profile "Taking applications" checkbox, which submits the whole settings form.
- The route guard accepts the recruiter permission. An admin Member has that permission without being in the recruiter unit. The API accepts the write from an account with `RECRUITER_LEAD` for any recruiter, and from another recruiter only for their own account. It answers 403 to any other signed-in caller before it checks the id or the body. For a caller it accepts, it answers 400 when the target account is missing or not in the recruiter unit, the id is malformed, or `sr1Enabled` is missing (`SetSr1Enabled` in `RecruitmentController.cs`). The run account is an admin and so has `RECRUITER_LEAD`, but it is not in that unit, so a write for itself gets the 400. One probe saw 403 for the run account before its promotion and the 400 after it. Run `v20270102123004-25a7029b2f53dace` sent a malformed id, and its own id without `sr1Enabled`: both answered 403 before the promotion and 400 after it (`<run>/evidence/probe-perm/result.json`).
- The SR1 Activity table shows an On or Off checkbox for each recruiter to an account with `RECRUITER_LEAD`, which an admin has (`recruitment-page.component.html`). Each checkbox sends the same `PUT` for that real recruiter, and the API accepts it. Never click one in a verify run.
- The React page `next:/recruitment` sends the same `PUT` from two panels (`next/src/app/pages/recruitment/side-panels.tsx`). The controls depend on two conditions: whether the SR1 activity panel has a row for the signed-in account, and whether the account has `RECRUITER_LEAD` (`recruitment-page.tsx` in the same folder).
  - The personal switch "Take applications" shows only when the account has its own activity row, for a lead too.
  - In the activity panel, a lead gets an editable switch, labelled `<name> takes applications`, on every row. Another recruiter gets that switch only on their own row, and a read-only status on every other row.
  - A recruiter with no activity row and no `RECRUITER_LEAD` gets no switch at all, only read-only statuses.
  - The run account has `RECRUITER_LEAD` and no activity row. In run `v20261225212119-b2886aa63c38a331` a probe saw no personal switch and one editable switch for each of the 5 existing rows. Those rows are real recruiters. Never click one in a verify run. The driver does not open this page, and [unmapped.md](unmapped.md) claims its route.
- Adding the run account to the recruiter unit would change a shared record. The drive does not click Enable or Disable.
- `recruiter-availability.spec.ts` asserts the client sends only the availability field. `RecruitmentSr1AvailabilityTests` asserts that a recruiter can change their own setting and gets 403 for another recruiter's, that a `RECRUITER_LEAD` caller can change another recruiter's, that a member with no recruiter role gets 403, and that a target who is not a recruiter gets 400. A refused write changes neither account.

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
