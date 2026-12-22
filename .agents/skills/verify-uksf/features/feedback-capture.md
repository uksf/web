# Feedback capture

An allowed account freezes the live React site, pins comments to elements or drawn areas, and queues the capture. A normal account sees no trigger. The queue is not a message to a Pi session.

## Sub-features

- `GET /feedback-captures/allowed` returns `{ allowed: true }` or `{ allowed: false }`. A missing or empty `FEEDBACK_CAPTURE_ACCOUNT_IDS` list allows nobody. The check uses the real account, which is the impersonator while impersonating.
- Create, list, read, screenshot, and resolve refuse anyone not on that list. Unauthenticated callers get 401.
- The React trigger renders only after the allowed check. A later check that fails with an error keeps the current answer. The overlay and the error recorder are separate chunks, so other accounts do not download them.
- A capture stores the method, path, and status of failed API calls. For each `console.error` call it stores the error name and the time, never the text.
- Any element with `data-feedback-secret` is a fixed-size mask in the image and is left out of the pin text. Log text, build output, their search fields, failed-page details, message dialogs, inline API errors in forms and validation reports always carry it. A new place that shows raw API error or report text must add it: nothing enforces it.
- A route change while a capture is open closes it with a message.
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

Install the React app's packages first: `cd next && bun install --frozen-lockfile`. The driver starts its own React dev server on port 4300 and stops it at the end. It does not write `FEEDBACK_CAPTURE_ACCOUNT_IDS` and does not create a capture.

1. Sign in to the React app with the run account.
2. Open `/home`.
3. Check that no Feedback control is shown. The run account is not on the allowlist, and an empty list allows nobody.

## Data

- No fixture and no variable write. The allowlist stays as it is in `devLocal`.
- Not driven: creating, listing, or resolving a capture. Those paths need an account on the allowlist, and this driver must not put one there. `next/test/app/feedback-capture.spec.ts` covers the overlay against a stub API.
