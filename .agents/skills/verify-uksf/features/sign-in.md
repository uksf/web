# Sign-in

A member or applicant signs in to the website.

## Sub-features

- Email and password sign-in through `POST /auth/login`, which returns a token the web app stores.
- Passkey sign-in through `POST /auth/passkey/options` and `POST /auth/passkey`.
- Passkey autofill: when the browser reports conditional mediation, `/login` calls `POST /auth/passkey/options` as the page opens and offers saved passkeys in the email field's autofill (`login.component.ts`, `offerPasskeyAutofill`). The password sign-in in one run made that call once before `POST /auth/login`, with no passkey chosen.
- After a password sign-in, the app tries to save a passkey without a prompt (`PasskeyService.upgradeAfterPasswordSignIn`). It acts only when the browser reports `conditionalCreate` and `GET /passkeys` lists none, then calls `POST /passkeys/options/automatic` and `POST /passkeys`. The sign-in does not wait for it, and the method hides its own errors. In one run the headless browser got 200 from `GET /passkeys` and `POST /passkeys/options/automatic`, created no credential, and never called `POST /passkeys`.
- Password reset: `POST /auth/passwordReset` with the email mails a link to `/login?reset=<code>` (`RequestPasswordResetCommand.cs`), and `POST /auth/passwordReset/{code}` with the email and new password sets it and signs the user in (`AuthController.cs`).
- After sign-in, the Angular header shows the account's display name in a viewport wider than 768px. At 768px or less the name is hidden (`header-bar.component.scss`). The React header has one profile button, labelled `Profile menu, <name>`. It shows the name from 640px and the initials at 639px or less (`next/src/app/shell/profile-menu.tsx`, `use-phone.ts`). One probe saw `Agent.V` at 640px and `VA` at 639px. The sign-in drive does not open the React app. `/login` is for signed-out visitors only: a signed-in browser goes to `/home` (`app.routes.ts`).
- SignalR hubs: `SignalRService.connect` (`signalr.service.ts`) builds a `@microsoft/signalr` connection to `<apiUrl>/hub/<name>` with the WebSockets transport, and its `accessTokenFactory` returns the current session token each time the library calls it. A successful `GET /auth/refresh` stores the new token as the session token (`authentication.service.ts`, `refresh`). The sign-in drive (`scripts/drive-signup.mjs`) checks the header text and takes a screenshot. It does not record or check hub traffic.

## Entry points

- `web:/login`
- `web:/home`
- `api:POST /auth/login`
- `api:POST /auth/passkey/options`
- `api:GET /passkeys`
- `api:POST /passkeys/options/automatic`
- `api:GET /auth/refresh`
- `api:GET /accounts`
- `api:GET /version`
- `hub:UtilityHub`
- `api:GET /notifications`
- `hub:NotificationHub`
- `hub:AccountHub`
- `api:GET /teamspeak/onlineAccounts`
- `api:GET /instagram`
- `hub:TeamspeakClientsHub`

## How to get to it

- The header **Sign in** control, or the route `/login`. In the Angular app its form depends on `window.screen.width`, not the viewport (`header-bar.component.ts`, `header-bar.component.html`): above 768 a button with a `person` icon and the text "Sign in", from 376 to 768 a text-only "Sign in" button, and at 375 or less a `person` icon with no text. Each opens `/login`. One run checked all three with Playwright `screen` widths 1280, 600, and 360 (`<run>/evidence/header-probe/result.json`). A page that needs an account redirects to plain `/login` and stores the destination in localStorage key `auth_redirect_url` (`src/app/login-redirect.ts`, and `auth-http-interceptor.ts` after a 401). An empty destination, or one that starts with `/login`, is not stored (`redirect.service.ts`). After sign-in and a successful permission refresh, the app goes to the stored destination, or to `/home` when none is stored.
- The Angular `/application` page shows a signed-out visitor "If you have already started an application, please sign in to continue the application". Its **sign in** link opens `/login?redirect=application` (`application-page.component.html`), and the Communications step navigates to the same URL (`application-communications.component.ts`). The login page never reads the `redirect` query parameter (`login.component.ts`, `onLoggedIn` reads only `auth_redirect_url`), so the user lands on `/home`, not on the application. One run followed that link, signed in, and landed on `/home` (`<run>/evidence/redirect-probe/result.json`). The React page differs: its sign-in link stores `/application` as the destination and opens plain `/login` (`next/src/app/pages/application/application-parts.tsx`), so the user returns to the application. Run `v20270101122254-a7190ae2f2d6c350` followed it and landed on `/application` (`<run>/evidence/probe-signup/result.json`).

## Driving it with Playwright

1. In a new browser context, open `/login`.
2. Fill `app-login input[type=email]` with the email and `app-login input[type=password]` with the password.
3. Click the inner `button` of the `app-button` in `app-login` whose text is exactly "Sign in" (`drive-signup.mjs`, sign-in block). The other button is "Sign in with a passkey".
4. Wait for the URL to reach `/home`, then for `app-header-bar`.
5. Check that the header text contains the display name. For the run account it is `Agent.V`, or `Cdt.Agent.V` when sign-in runs after the Details submit. The driver checks that the header contains `Agent.V`, which matches both.

Evidence: a screenshot of the signed-in page and the header text check in `result.json`.

## Gotchas

- Without a stored redirect, an account that has not finished its application still lands on `/home`. **Apply** resumes the application at its current step.
- The email field has `autocomplete="username webauthn"`. The repo's `e2e/auth.setup.ts` selects `app-login input[type="email"]` and the "Sign in" button, the same elements as this recipe.
- Passkey and password reset are not driven yet. Password reset mail lands in `<run>/email` like the sign-up code.
