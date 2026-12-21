# Steam linking

A signed-in account starts a Steam connection from the application Communications step or from their profile. The browser reaches Steam's sign-in page. An invalid return shows "Steam failed to connect". The drive does not complete a Steam login.

## Sub-features

- On the base, Continue navigates the browser to `GET /steamconnection/application` from Communications and `GET /steamconnection` from the profile. Those handlers challenge straight to Steam. They store the return origin in memory, not in Mongo.
- On the head (web `926be9f2`, API `cb09888d`), Continue posts `POST /steamconnection/start` with the page origin and an application flag. The response is a challenge URL. The page navigates to `GET /steamconnection/challenge/{transaction}`. The old GET start handlers remain and reject the old navigation. The transaction id is the `steamLinkTransactions` document id, and its only subject is the run account.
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

- Sign up and stop on the Communications step, or open `/profile` while signed in.
- The run account is `verify+<run-id>@uksf-verify.invalid`. Steam runs before `verify-seed.cs apply`, so the account is still a confirmed applicant.

## Driving it with Playwright

`drive-steam.mjs <run> <run-id> <scripts> [--expect post|get]`

1. Create the run account through the sign-up form. Refuse if it already exists.
2. `verify-seed.cs prepare` records fixture ids and writes nothing. Add `fixtures` to `<run>/owned`.
3. Click Connect Steam, then Continue. Record the challenge token in `<run>/fixture-writes.json` as soon as the start response returns it.
4. Wait until the browser is on `steamcommunity.com` or `steampowered.com`. Do not sign in to Steam.
5. Open `/profile?steamid=fail` and `/application?steamid=fail` and wait for "Steam failed to connect".

## Data

- The head writes `steamLinkTransactions` for the run account. Cleanup deletes recorded tokens and any link whose `accountId` is the run account, then recounts that set to zero.
- The base writes no Steam link record.

## Not driven

- A completed Steam login, a successful Steam id write, and Discord or TeamSpeak linking.
