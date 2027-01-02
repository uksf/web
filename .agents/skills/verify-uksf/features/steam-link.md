# Steam linking

A signed-in member starts a Steam connection from their profile. The browser reaches Steam's sign-in page. A return with `steamid=fail` shows "Steam failed to connect" in the Angular app and "Steam did not connect" in the React app. The drive does not complete a Steam login.

## Sub-features

- Continue from the profile posts `POST /steamconnection/start` with the page origin. The response is a challenge URL. The page navigates to `GET /steamconnection/challenge/{transaction}`. The old start routes `GET /steamconnection` and `GET /steamconnection/application` remain and answer 400 with `Steam connection must be started while signed in`. The transaction id is the `steamLinkTransactions` document id, and its only subject is the run account.
- After a matched Steam login, the API returns the browser to `/profile` or `/application` with `steamid` and `validation` in the query. The page then posts `POST /steamcode/{steamId}` with that code, and the API stores the Steam id only when the code belongs to the signed-in account, was issued for the same Steam id, and has not expired. Otherwise it answers 400 and the page shows "Confirmation code was invalid or expired. Please try again". One probe opened `/profile` with a made-up id and code and saw that answer, and the account got no Steam id. The driver does not open such a return.
- The Angular app can also open a "Connect Steam" prompt, whose button starts the same POST (`checkConnections` in `account.service.ts`). It runs when the app loads the signed-in account and when a connection result dialog on `/profile` closes.
  - The account must be a Member with at least one TeamSpeak identity and no `steamname`. With no TeamSpeak identity, the prompt asks for TeamSpeak instead.
  - No prompt opens when the URL contains `validation` or `application`, when another dialog is open, or when an earlier connection prompt is still open. So `/application` and a return with a code show none at that check, and that is not a fault. `/home` and `/profile` can show it.
  - The prompt is not the Connect Steam button of the Communications step, and it is not the dialog that reports the result of a return ("Steam failed to connect", "Steam successfully connected", or the 400 text). After that result dialog closes on `/profile`, the prompt can open, because the page has dropped the query.
  - One probe gave the account a TeamSpeak identity in the browser's copy of `GET /accounts`, saw the prompt, and reached Steam from its button. The driver does not cover the prompt.
- The React profile and Communications step start the same POST from their own buttons (`next/src/app/pages/profile/profile-connect.tsx`, `next/src/app/pages/application/communications-step.tsx`). The driver covers neither.
- The application Communications Steam button is not driven. That page stays on TeamSpeak until the account has a TeamSpeak identity. The verify-mode call `POST /accounts/verify/comms` sets TeamSpeak, Steam, and Discord together, so it skips the Steam button. Its start is the same POST with an application flag.
- The Angular `/profile` and `/application` show "Steam failed to connect" when the return query is `steamid=fail`. That path needs no Steam login. On `/application` the Communications component shows it, so the account must be on the Communications step.
- The React `/profile` and `/application` show "Steam did not connect" for the same query. React `/application` shows it whatever step the account is on, because the page handles the return before it picks the step (`next/src/app/pages/application/application-page.tsx`). Two probes saw it: one with an account on Communications, and one with a promoted Member (`<run>/evidence/probe-react/result.json` in run `v20270101122323-d99fbbe07e2a06e1`). The driver does not open these pages.
- `drive-steam.mjs` expects the POST start. `--expect get` is only for an older checkout whose Continue navigates to `GET /steamconnection`, before web `364c81c6` and API `e78ddd21`. A mismatch fails the drive.

## Entry points

- `web:/profile`
- `api:GET /steamconnection`
- `api:GET /steamconnection/application`
- `api:POST /steamconnection/start`
- `api:GET /steamconnection/challenge/{transaction}`
- `api:GET /steamconnection/success/{transaction?}`
- `api:GET /steamconnection/success/application/{transaction?}`
- `api:POST /steamcode/{steamId}`

## How to get to it

- Sign up, apply the run fixtures, sign in again so the token matches the promoted member, and open `/profile`.
- The run account is `verify+<run-id>@uksf-verify.invalid`.

## Driving it with Playwright

`drive-steam.mjs <run> <run-id> <scripts> [--expect post|get]`

1. Create the run account through the sign-up form. Refuse if it already exists. Open `/application?steamid=fail` while the account is on Communications and wait for "Steam failed to connect".
2. Run `verify-seed.cs prepare`, which records the fixture ids and writes nothing to the database. Add `fixtures` to `<run>/owned`. Then run `verify-seed.cs apply`, which writes the fixtures and promotes the run account. Keep this order: `down` removes fixtures only when `owned` lists them, so an interrupted `apply` is still cleaned up.
3. Sign in again, open `/profile`, cancel the prompt to connect TeamSpeak when it shows, click Connect Steam, then Continue.
4. Wait until the browser is on `steamcommunity.com` or `steampowered.com`, then record the challenge token in `<run>/fixture-writes.json`. Do not sign in to Steam. When the browser never reaches Steam, the token is not recorded, and cleanup finds the link by the run account's id.
5. Open `/profile?steamid=fail` and wait for "Steam failed to connect".

## Gotchas

- Give this drive its own run: `up`, the doctor, `drive-steam.mjs`, then `down`. It needs a new account (`fresh: true`), and `ensureAccount` in `account-session.mjs` refuses with "this drive needs a new account" when the run account exists. The sign-up drive (with or without `--details`) and the availability, build, feedback, lifecycle, reinstatement, server, and unit drives all create the run account, so this drive fails after any of them. It also fails when it is repeated in the same run. It passed alone in run `v20261225212535-3e7e77589407ac06`.
- A doctor after this drive can fail its last check on an extra open connection to port 443. The doctor rule in [../SKILL.md](../SKILL.md) applies. Example: in run `v20261225212535-3e7e77589407ac06` two doctors after the drive each failed only that check, and both showed one extra connection, `23.220.112.216:443`. On that day `steamcommunity.com` resolved to that address. In run `v20261230123214-e6bc986913adb40a` the extra connection was `2.16.194.156:443`, which was also an address of `steamcommunity.com` that day. What opened the connection is not proven.
- `POST /steamconnection/start` accepts only a return origin that the API settings allow (`CanonicalOrigin` in `SteamLinkService.cs`). The run's API refuses `http://localhost:4300`, the origin that the React drivers use, with 400 and `Return origin is not allowed`. In run `v20261225212420-afa30ba759a84022` the browser did not reach Steam, and `<run>/api.log` recorded that message. So a Steam start from the React app does not reach Steam in a verify run.

## Data

- `POST /steamconnection/start` writes `steamLinkTransactions` for the run account. Cleanup deletes recorded tokens and any link whose `accountId` is the run account, then recounts that set to zero.

## Not driven

- A completed Steam login, a successful Steam id write, and Discord or TeamSpeak linking.
- The application Communications Steam button. The page does not show it until a TeamSpeak identity exists, and the drive has no way to set one without Steam and Discord.
