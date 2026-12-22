# Steam linking

A signed-in member starts a Steam connection from their profile. The browser reaches Steam's sign-in page. An invalid return shows "Steam failed to connect". The drive does not complete a Steam login.

## Sub-features

- On the base, Continue from the profile navigates the browser to `GET /steamconnection`. That handler challenges straight to Steam and stores the return origin in memory, not in Mongo.
- On the head (web `926be9f2`, API `cb09888d`), Continue posts `POST /steamconnection/start` with the page origin. The response is a challenge URL. The page navigates to `GET /steamconnection/challenge/{transaction}`. The old GET start handlers remain and reject the old navigation. The transaction id is the `steamLinkTransactions` document id, and its only subject is the run account.
- The application Communications Steam button is not driven. That page stays on TeamSpeak until the account has a TeamSpeak identity, and verify mode does not create one. The base application start is `GET /steamconnection/application`; the head start is the same POST with an application flag.
- Both pages show "Steam failed to connect" when the return query is `steamid=fail`. That path needs no Steam login.
- `drive-steam.mjs --expect post` is the head contract. `drive-steam.mjs --expect get` is the base contract. A mismatch fails the drive.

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

1. Create the run account through the sign-up form. Refuse if it already exists.
2. `verify-seed.cs prepare` records fixture ids, then `apply` writes them and promotes the run account. Add `fixtures` to `<run>/owned`.
3. Sign in again, open `/profile`, click Connect Steam, then Continue. Record the challenge token in `<run>/fixture-writes.json` as soon as the start response returns it.
4. Wait until the browser is on `steamcommunity.com` or `steampowered.com`. Do not sign in to Steam.
5. Open `/profile?steamid=fail` and wait for "Steam failed to connect". The application page does not load Communications, so `/application?steamid=fail` shows no message.

## Data

- The head writes `steamLinkTransactions` for the run account. Cleanup deletes recorded tokens and any link whose `accountId` is the run account, then recounts that set to zero.
- The base writes no Steam link record.

## Not driven

- A completed Steam login, a successful Steam id write, and Discord or TeamSpeak linking.
- The application Communications Steam button. The page does not show it until a TeamSpeak identity exists, and verify mode does not connect TeamSpeak.
