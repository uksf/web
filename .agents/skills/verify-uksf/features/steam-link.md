# Steam linking

A signed-in member starts a Steam connection from their profile. The browser reaches Steam's sign-in page. An invalid return shows "Steam failed to connect". The drive does not complete a Steam login.

## Sub-features

- Continue from the profile posts `POST /steamconnection/start` with the page origin. The response is a challenge URL. The page navigates to `GET /steamconnection/challenge/{transaction}`. The old start routes `GET /steamconnection` and `GET /steamconnection/application` remain and answer 400 with `Steam connection must be started while signed in`. The transaction id is the `steamLinkTransactions` document id, and its only subject is the run account.
- The application Communications Steam button is not driven. That page stays on TeamSpeak until the account has a TeamSpeak identity. The verify-mode call `POST /accounts/verify/comms` sets TeamSpeak, Steam, and Discord together, so it skips the Steam button. Its start is the same POST with an application flag.
- `/profile` and `/application` show "Steam failed to connect" when the return query is `steamid=fail`. That path needs no Steam login. On `/application` the Communications component shows it, so the account must be on the Communications step.
- `drive-steam.mjs` expects the POST start. `--expect get` is only for an older checkout whose Continue navigates to `GET /steamconnection`, before web `364c81c6` and API `e78ddd21`. A mismatch fails the drive.

## Entry points

- `web:/profile`
- `api:GET /steamconnection`
- `api:GET /steamconnection/application`
- `api:POST /steamconnection/start`
- `api:GET /steamconnection/challenge/{transaction}`
- `api:GET /steamconnection/success/{transaction?}`
- `api:GET /steamconnection/success/application/{transaction?}`

## How to get to it

- Sign up, apply the run fixtures, sign in again so the token matches the promoted member, and open `/profile`.
- The run account is `verify+<run-id>@uksf-verify.invalid`.

## Driving it with Playwright

`drive-steam.mjs <run> <run-id> <scripts> [--expect post|get]`

1. Create the run account through the sign-up form. Refuse if it already exists. Open `/application?steamid=fail` while the account is on Communications and wait for "Steam failed to connect".
2. Run `verify-seed.cs prepare`, which records the fixture ids and writes nothing to the database. Add `fixtures` to `<run>/owned`. Then run `verify-seed.cs apply`, which writes the fixtures and promotes the run account. Keep this order: `down` removes fixtures only when `owned` lists them, so an interrupted `apply` is still cleaned up.
3. Sign in again, open `/profile`, click Connect Steam, then Continue.
4. Wait until the browser is on `steamcommunity.com` or `steampowered.com`, then record the challenge token in `<run>/fixture-writes.json`. Do not sign in to Steam. When the browser never reaches Steam, the token is not recorded, and cleanup finds the link by the run account's id.
5. Open `/profile?steamid=fail` and wait for "Steam failed to connect".

## Data

- `POST /steamconnection/start` writes `steamLinkTransactions` for the run account. Cleanup deletes recorded tokens and any link whose `accountId` is the run account, then recounts that set to zero.

## Not driven

- A completed Steam login, a successful Steam id write, and Discord or TeamSpeak linking.
- The application Communications Steam button. The page does not show it until a TeamSpeak identity exists, and the drive has no way to set one without Steam and Discord.
