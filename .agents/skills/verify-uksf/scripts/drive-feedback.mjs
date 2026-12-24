import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { API, credentials, ensureAccount, launch, promoteSession, recordFunnel } from "./account-session.mjs";
import { NEXT, answerNextFromBuild, buildNext } from "./next-site.mjs";
import { driverArguments, holdLease, recordOwnership, requireOwned, reserveEvidence, seed } from "./verify-lib.mjs";

const { runDir, runId, scripts } = driverArguments("drive-feedback.mjs");
const evidence = join(runDir, "evidence", "feedback");
const RENDER_MS = 2_000;
let browser;
let page;

holdLease(runDir);
reserveEvidence(evidence);
requireOwned(scripts, runId);
try {
  const build = buildNext(evidence);
  ({ browser, page } = await launch(runId));
  await answerNextFromBuild(page, build);
  const account = await ensureAccount(page, { runDir, runId, scripts, fresh: false });
  seed(runDir, scripts, runId, account.accountId, "prepare");
  recordOwnership(runDir, "fixtures");
  seed(runDir, scripts, runId, account.accountId, "apply");
  await promoteSession(page, runId);
  const { email, password } = credentials(runId);
  await page.goto(`${NEXT}/login`);
  await page.locator('input[autocomplete^="username"], input[type=email]').first().fill(email);
  await page.locator('input[type=password]').first().fill(password);
  const answer = page.waitForResponse((response) => response.url() === `${API}/feedback-captures/allowed` && response.request().method() === "GET", { timeout: 30_000 });
  answer.catch(() => {});
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(`${NEXT}/home`, { timeout: 30_000 });
  const reply = await answer;
  const replyBody = await reply.text();
  if (reply.status() !== 200 || JSON.parse(replyBody).allowed !== false) throw new Error(`GET /feedback-captures/allowed answered ${reply.status()} ${replyBody}, expected 200 with allowed false`);
  await page.getByText("The week ahead").waitFor();
  await page.waitForTimeout(RENDER_MS);
  const trigger = page.getByTestId("feedback-trigger").or(page.getByRole("button", { name: "Feedback" }));
  if (await trigger.count()) throw new Error("the run account saw the Feedback control, but this driver does not put any account on the allowlist");
  await page.screenshot({ path: join(evidence, "01-no-trigger.png"), fullPage: true });
  const result = {
    feature: "feedback-capture",
    pass: true,
    allowedReply: JSON.parse(replyBody),
    triggerVisible: false,
    reason: `The API answered that the run account may not capture, and no trigger showed ${RENDER_MS}ms later. This driver does not write FEEDBACK_CAPTURE_ACCOUNT_IDS or create a capture.`,
    evidence
  };
  writeFileSync(join(evidence, "result.json"), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ feature: "feedback-capture", pass: true, triggerVisible: false, evidence }));
} catch (error) {
  if (page) await page.screenshot({ path: join(evidence, "failure.png"), fullPage: true }).catch(() => {});
  writeFileSync(join(evidence, "result.json"), JSON.stringify({ feature: "feedback-capture", pass: false, error: String(error) }, null, 2));
  console.error(String(error));
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  try { recordFunnel(runDir, scripts, runId); } catch (error) { console.error(`funnel event ids were not recorded: ${error.message}`); }
}
