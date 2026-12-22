import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { dismissTeamspeak, ensureAccount, launch, promoteSession, recordFunnel, watchApi, WEB } from "./account-session.mjs";
import { reinstateButton } from "./drive-checks.mjs";
import { driverArguments, holdLease, recordOwnership, requireOwned, reserveEvidence, seed } from "./verify-lib.mjs";

const { runDir, runId, scripts } = driverArguments("drive-reinstatement.mjs");
const evidence = join(runDir, "evidence", "reinstatement");
const reason = "POST /discharges/reinstate updates the discharge and the account, assigns the member to the shared Basic Training unit, and notifies other personnel. The run does not click Reinstate.";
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
  const fixtures = seed(runDir, scripts, runId, account.accountId, "apply");
  await promoteSession(page, runId);
  await page.goto(`${WEB}/personnel/discharges?filter=${encodeURIComponent(fixtures.dischargeName)}`);
  await dismissTeamspeak(page);
  await page.getByText(fixtures.dischargeName, { exact: true }).waitFor();
  await reinstateButton(page, fixtures.dischargeName).waitFor();
  if (watched.some((call) => call.method === "POST" && call.url.includes("/discharges/reinstate"))) throw new Error("the page posted a reinstatement before it was clicked");
  const shot = join(evidence, "01-reinstate-visible.png");
  await page.screenshot({ path: shot, fullPage: true });
  const result = { feature: "discharge-reinstatement", blocked: true, controlVisible: true, reason, discharge: fixtures.dischargeName, clicked: false, evidence, screenshot: shot };
  writeFileSync(join(evidence, "result.json"), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ feature: "discharge-reinstatement", blocked: true, controlVisible: true, evidence }));
} catch (error) {
  if (page) await page.screenshot({ path: join(evidence, "failure.png"), fullPage: true }).catch(() => {});
  writeFileSync(join(evidence, "result.json"), JSON.stringify({ feature: "discharge-reinstatement", blocked: true, controlVisible: false, reason, error: String(error) }, null, 2));
  console.error(String(error));
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  try { recordFunnel(runDir, scripts, runId); } catch (error) { console.error(`funnel event ids were not recorded: ${error.message}`); }
}
