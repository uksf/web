# Feedback capture

An allowed account freezes the live React site, pins comments to elements or drawn areas, and queues the capture. A normal account sees no trigger. The queue is not a message to a Pi session.

## Sub-features

- `GET /feedback-captures/allowed` returns `{ allowed: true }` or `{ allowed: false }`. A missing or empty `FEEDBACK_CAPTURE_ACCOUNT_IDS` list allows nobody. The check uses the real account, which is the impersonator while impersonating.
- Create, list, read, screenshot, and resolve refuse anyone not on that list. Unauthenticated callers get 401.
- The React trigger renders only after the allowed check. A later check that fails with an error keeps the current answer. The overlay and the error recorder are separate chunks, so other accounts do not download them.
- Recording starts once the account is allowed and the recorder has loaded. A capture holds the latest 20 failed API calls and the latest 20 `console.error` calls. For a failed call it stores the method, path without its query, and status of the call, with status 0 for a network failure. It leaves out aborted calls and calls to `/feedback-captures`. For each `console.error` call it stores the error name (or `console.error` when there is no plain name) and the time, never the text.
- In the image, an HTML element with `data-feedback-secret` that has text shows a mask in a box of fixed size. A marked input or textarea shows a mask in place of its value, and an empty one can show its placeholder. The pin text leaves out marked content. Log text, build output, their search fields, failed-page details, message dialogs, many inline API errors in forms, and validation reports carry it. Nothing enforces the attribute: the sign-in form shows the API's error text without it (`next/src/app/pages/login/`).
- An input or textarea is also masked without the attribute when its type is `password`, or when its name, id, or `autocomplete` contains `token`, `password`, `secret`, or `code` in any case (`secretField` in `next/src/app/shell/feedback-redact.ts`). One probe on 2026-12-29 added inputs to a page of the React app, with the allowed reply and the capture post answered in the browser. The image in the capture post showed the same mask for two different values in a password input, in one with the id `promoCode`, in one with the name `apiToken`, and in one with `autocomplete="one-time-code"`. It showed the value of a plain text input.
- A change of path or query while an unsaved capture is open closes it with a message.
- `next/scripts/feedback.mjs` lists, shows, saves a screenshot, and resolves a capture. It reads `UKSF_API_URL` and `UKSF_API_TOKEN` and never prints the token.

## Entry points

- `api:GET /feedback-captures/allowed`
- `api:POST /feedback-captures`
- `api:GET /feedback-captures`
- `api:GET /feedback-captures/{id}`
- `api:GET /feedback-captures/{id}/screenshot`
- `api:POST /feedback-captures/{id}/resolve`

## How to get to it

- Sign in to the React app. The Feedback control sits at the bottom right only when the API says the account may capture.

## Driving it with Playwright

`drive-feedback.mjs <run> <run-id> <scripts>`

Install the React app's packages first: `cd next && bun install --frozen-lockfile`. The driver builds the React app in development mode, so that it calls the run's API, and the browser context answers `http://localhost:4300` from that build. Nothing listens on port 4300. It does not write `FEEDBACK_CAPTURE_ACCOUNT_IDS` and does not create a capture.

1. Sign in to the React app with the run account.
2. Open `/home`.
3. Wait for the home page and the reply to `GET /feedback-captures/allowed`, and check that it is 200 with `allowed` false. Two seconds later, check that no Feedback control is shown. A check before the reply proves nothing, because the control is hidden until the reply arrives.

## Data

- The driver applies the same recorded fixtures as the other drivers and makes the run account an admin Member. It writes no variable, so the allowlist stays as it is in `devLocal`.
- Not driven: creating, listing, or resolving a capture. Those paths need an account on the allowlist, and this driver must not put one there. `next/test/app/feedback-capture.spec.ts` covers the overlay against a stub API.
