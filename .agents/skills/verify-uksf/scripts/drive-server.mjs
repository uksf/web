import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { dismissTeamspeak, ensureAccount, launch, promoteSession, recordFunnel, watchApi, WEB } from "./account-session.mjs";
import { maskedShot } from "./drive-checks.mjs";
import { driverArguments, holdLease, recordOwnership, requireOwned, reserveEvidence, seed } from "./verify-lib.mjs";

const { runDir, runId, scripts } = driverArguments("drive-server.mjs");
const evidence = join(runDir, "evidence", "server");
const entry = `verify-entry-${runId}`;
const admin = `verify-admin-${runId}`;
const passwordFields = ["Server Password", "Admin Password"];
let page;
let browser;

async function valueIs(label, expected) {
  const field = page.getByLabel(label);
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    if ((await field.inputValue().catch(() => "")) === expected) return;
    await page.waitForTimeout(200);
  }
  throw new Error(`${label} did not show the stored value`);
}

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
  await page.goto(`${WEB}/operations/servers`);
  await dismissTeamspeak(page);
  const card = page.locator("mat-card").filter({ hasText: fixtures.serverName });
  await card.waitFor();
  await card.locator("button", { has: page.locator("mat-icon", { hasText: "edit" }) }).click();
  await page.getByText("Edit Server").waitFor();
  await valueIs("Server Password", entry);
  await valueIs("Admin Password", admin);
  await page.getByLabel("Headless clients required").fill("1");
  await page.getByRole("button", { name: "Submit" }).click();
  await page.getByText("Edit Server").waitFor({ state: "hidden" });
  const launched = watched.filter((call) => call.url.includes("/launch"));
  if (launched.length) throw new Error(`the editor started a game server: ${launched.map((call) => `${call.method} ${call.url}`).join(", ")}`);
  await card.locator("button", { has: page.locator("mat-icon", { hasText: "edit" }) }).click();
  await valueIs("Server Password", entry);
  await valueIs("Admin Password", admin);
  await valueIs("Headless clients required", "1");
  const shot = join(evidence, "01-passwords-unchanged.png");
  await maskedShot(page, shot, passwordFields);
  const result = { feature: "server-editor", pass: true, server: fixtures.serverName, headless: 1, passwordsUnchanged: true, launched: false, evidence, screenshot: shot };
  writeFileSync(join(evidence, "result.json"), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ feature: "server-editor", pass: true, passwordsUnchanged: true, launched: false, evidence }));
} catch (error) {
  if (page) await maskedShot(page, join(evidence, "failure.png"), passwordFields).catch(() => {});
  writeFileSync(join(evidence, "result.json"), JSON.stringify({ feature: "server-editor", pass: false, error: String(error) }, null, 2));
  console.error(String(error));
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  try { recordFunnel(runDir, scripts, runId); } catch (error) { console.error(`funnel event ids were not recorded: ${error.message}`); }
}
