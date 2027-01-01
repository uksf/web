# Application sign-up

A visitor applies to join UKSF. The first three steps create an account and confirm its email address.

## Sub-features

- Information step: the joining requirements, with a Next button.
- Identity step: email, password and confirmation (or a passkey), first and last name, date of birth, and nation of residence. Next creates the account through `POST /accounts/create` and signs the visitor in.
- Email Confirmation step: the API mails a 24-character code. Entering it calls `POST /accounts/code`, sets the account's `membershipState` from `Unconfirmed` (0) to `Confirmed` (1), and moves to the Communications step.
- A wrong or expired code: `POST /accounts/code` answers 400, deletes the account's codes, and mails a new one (`AccountsController.cs`). The page opens a dialog, and closing it empties the field. The new code then confirms the account.
- Resend: the "Resend Code" button calls `POST /accounts/resend-email-code`, which also replaces the code. The page shows "Resent email confirmation code", and the button then stays disabled.

## Entry points

- `web:/application`
- `api:GET /accounts/exists`
- `api:GET /accounts/nations`
- `api:POST /accounts/create`
- `api:POST /accounts/code`
- `api:POST /application/analytics/event`
- `api:GET /auth/refresh`
- `api:GET /accounts`
- `api:GET /version`
- `hub:UtilityHub`
- `api:GET /notifications`
- `hub:NotificationHub`
- `hub:AccountHub`
- `api:GET /teamspeak/online`
- `hub:TeamspeakClientsHub`

## How to get to it

- The sidebar entry **Application** (shown to visitors who are not signed in and to signed-in accounts that are not yet members), or the route `/application`. The header button **Apply** appears only for a signed-in account whose email is confirmed (`ngxPermissionsOnly CONFIRMED`, `header-bar.component.html:21-25`), so a visitor sees only **Sign in** in the header.
- Opening `/application` with an account that has not finished its application shows its current step. Signing in without a stored redirect lands on `/home`; **Apply** resumes the application.

## Driving it with Playwright

1. Open `/application` and wait for the text "Application to join UKSF".
2. Click the last `app-button` with text "Next" inside `app-application-info`.
3. Click "Use a password instead". This link is present only when the browser supports passkeys. Without that support the step already shows the password fields, so skip the click. Fill `input[type=email]`, both `input[autocomplete="new-password"]`, `given-name`, `family-name`, `bday-day`, `bday-month`, and `bday-year`.
4. Click the visible input of `app-dropdown` in `app-application-identity`, fill "United Kingdom", and click the matching `mat-option`.
5. Click "Next" in `app-application-identity`. Wait for the field labelled "Enter confirmation code".
6. Read the code from the newest `.eml` in `<run>/email` whose `To:` header is the run's email. The body is base64-encoded HTML. The code is the only 24-character hex string.
7. Fill the code. The field submits itself at 24 characters. Wait for `app-application-communications`.

Evidence: a screenshot after steps 1, 4, 5, and 7, the `.eml` path, and `verify-data account` output before and after the code.

## Gotchas

- The driver's first page load can time out, cause not known. In one run on the Linux host, the driver's `page.goto` of `/application` hit Playwright's 30-second `load` timeout and the screenshot showed only "Loading", although `up` had seen HTTP 200 and the doctor was healthy. The driver then fails before it creates the account. Run `down`, then `up`, doctor, and the drive again. The next run passed.
- The identity step opens in passkey mode when the browser has `window.PublicKeyCredential` and `navigator.credentials` (`supported` in `passkey.service.ts`), else in password mode with no "Use a password instead" link. The Chromium that the driver starts has both. Use the password path, because the driver sets up no authenticator. The driver always clicks the link, so it needs a browser with that support.
- Mongo stores `membershipState` as a number. `verify-data account` prints the enum name.
- The Identity step's **Next** stays disabled until the form is valid, which includes the async email check `GET /accounts/exists` (`application-identity.component.html:132`, `application-identity.component.ts:152`). The driver clicks the inner `button` of `app-button`, which Playwright waits to enable. Clicking the `app-button` wrapper does nothing while the button is disabled, and the drive then times out waiting for `POST /accounts/create`.
- The Angular app's async email check puts the address into `?check=` with no encoding (`checkEmailExists` in `src/app/features/application/services/application.service.ts`). The React app in `next/` encodes it (`next/src/app/pages/application/identity-step.tsx`), and this skill does not drive that app. After the sign-up drive confirmed the account, one run called `GET /accounts/exists?check=` with the run email as the web sends it and got `false`, then with the `+` encoded as `%2B` and got `true` (the URLs and answers are in `<run>/evidence/probes/exists.tsv`, the account lookup in `account-at-exists.txt`). So the email check does not report a used address that contains `+`, such as the run email. This is a product defect, not the contract.
- After a wrong code, the Angular dialog shows only its Close button and no message. The API's 400 body does hold the reason: the code was invalid or expired, and a new code was sent. `authHttpInterceptor` rethrows that body, whose text is in `error`, but `application-email-confirmation.component.ts` reads `error.message`. This is a product defect, not the contract. Run `v20270101122945-6368cf911dd2adb3` recorded the body, the blank dialog, and the new mail (`<run>/evidence/probe-signup/result.json` and `bad-code.png`). The driver enters no wrong code.
- The email address must be unused. A second sign-up in the same run fails, so run `down` and `up` before you repeat it.
- The Communications step needs Teamspeak, which verify mode does not start. The plain drive stops there. With `--details` the driver seeds the comms fields and continues into [application-details.md](application-details.md).
- The application pages post funnel events to `POST /application/analytics/event` (`applicationFunnelEvents`): `info_page_view`, `info_page_next`, `info_page_duration`, `account_created`, and `email_confirmed`, plus `application_submitted` when the Details step is driven. The page also posts `comms_linked` when the Communications step completes. That step has no Next button: `checkModes` in `application-communications.component.ts` calls `next()` by itself once Teamspeak, Steam, and Discord are all connected, and `trackStepCompletion` in `application-page.component.ts` posts the event. The Details drive seeds the comms fields and reloads instead, so it never posts `comms_linked`. The driver sets their `visitorId` to `verify-<run-id>` and `down` deletes them.
