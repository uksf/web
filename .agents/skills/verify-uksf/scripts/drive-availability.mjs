import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { dismissTeamspeak, ensureAccount, launch, promoteSession, recordFunnel, watchApi, WEB } from "./account-session.mjs";
import { driverArguments, holdLease, recordOwnership, requireOwned, reserveEvidence, seed } from "./verify-lib.mjs";

const { runDir, runId, scripts } = driverArguments("drive-availability.mjs");
const evidence = join(runDir, "evidence", "availability");
const reason = "The availability switch calls PUT /recruitment/recruiters/{accountId}/sr1-enabled, and the API accepts that only for a member of the shared recruiter unit. Adding the run account to that unit changes a shared record, so the drive does not click Enable or Disable.";
let page;
let browser;

holdLease(runDir);
reserveEvidence(evidence);
requireOwned(scripts, runId);
try {
  ({ browser, page } = await launch(runId));
  const watched = watchApi(page);
  const account = await ensureAccount(page, { runDir, runId, scripts, fresh: false });
  seed(runDir, scripts, runId, account.accountId, "prepare");
  recordOwnership(runDir, "fixtures");
  seed(runDir, scripts, runId, account.accountId, "apply");
  await promoteSession(page, runId);
  await page.goto(`${WEB}/recruitment`);
  await dismissTeamspeak(page);
  await page.getByText("SR1 State").waitFor();
  const card = page.locator(".stats-item").filter({ has: page.getByRole("heading", { name: "SR1 State", exact: true }) });
  const control = card.getByRole("button", { name: /^(Enable|Disable)$/ });
  await control.waitFor();
  await control.scrollIntoViewIfNeeded();
  if (watched.some((call) => call.url.includes("/sr1-enabled"))) throw new Error("the page wrote recruiter availability before it was clicked");
  const shot = join(evidence, "01-switch-visible.png");
  await page.screenshot({ path: shot, fullPage: true });
  const result = { feature: "recruiter-availability", blocked: true, controlVisible: true, reason, clicked: false, evidence, screenshot: shot };
  writeFileSync(join(evidence, "result.json"), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ feature: "recruiter-availability", blocked: true, controlVisible: true, evidence }));
} catch (error) {
  if (page) await page.screenshot({ path: join(evidence, "failure.png"), fullPage: true }).catch(() => {});
  writeFileSync(join(evidence, "result.json"), JSON.stringify({ feature: "recruiter-availability", blocked: true, controlVisible: false, reason, error: String(error) }, null, 2));
  console.error(String(error));
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  try { recordFunnel(runDir, scripts, runId); } catch (error) { console.error(`funnel event ids were not recorded: ${error.message}`); }
}
