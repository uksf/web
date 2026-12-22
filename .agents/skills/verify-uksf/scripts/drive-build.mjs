import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { dismissTeamspeak, ensureAccount, launch, promoteSession, recordFunnel, WEB } from "./account-session.mjs";
import { driverArguments, holdLease, recordOwnership, requireOwned, reserveEvidence, seed } from "./verify-lib.mjs";

const { runDir, runId, scripts } = driverArguments("drive-build.mjs");
const evidence = join(runDir, "evidence", "build");
let page;
let browser;

holdLease(runDir);
reserveEvidence(evidence);
requireOwned(scripts, runId);
try {
  ({ browser, page } = await launch(runId));
  const account = await ensureAccount(page, { runDir, runId, scripts, fresh: false });
  seed(runDir, scripts, runId, account.accountId, "prepare");
  recordOwnership(runDir, "fixtures");
  const fixtures = seed(runDir, scripts, runId, account.accountId, "apply");
  await promoteSession(page, runId);
  await page.goto(`${WEB}/modpack/builds-dev?build=${fixtures.buildId}&log=true`);
  await dismissTeamspeak(page);
  await page.locator("span.wide", { hasText: "verify-step-1" }).waitFor();
  await page.locator("span.wide", { hasText: "verify-step-2" }).waitFor();
  const order = await page.locator("body").innerText();
  if (order.indexOf("verify-step-1") > order.indexOf("verify-step-2")) throw new Error("verify-step-2 rendered before verify-step-1");
  const shot = join(evidence, "01-steps-in-order.png");
  await page.screenshot({ path: shot, fullPage: true });
  const result = {
    feature: "build-log",
    pass: true,
    stepsInOrder: ["verify-step-1", "verify-step-2"],
    olderUpdateNotDriven: true,
    reason: "Verify mode starts no queued build, and no user action publishes an older build step. The display shows the seeded steps in order. modpack-builds-steps.component.spec.ts asserts that an older update does not replace a newer one.",
    evidence,
    screenshot: shot
  };
  writeFileSync(join(evidence, "result.json"), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ feature: "build-log", pass: true, stepsInOrder: true, olderUpdateNotDriven: true, evidence }));
} catch (error) {
  if (page) await page.screenshot({ path: join(evidence, "failure.png"), fullPage: true }).catch(() => {});
  writeFileSync(join(evidence, "result.json"), JSON.stringify({ feature: "build-log", pass: false, error: String(error) }, null, 2));
  console.error(String(error));
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  try { recordFunnel(runDir, scripts, runId); } catch (error) { console.error(`funnel event ids were not recorded: ${error.message}`); }
}
