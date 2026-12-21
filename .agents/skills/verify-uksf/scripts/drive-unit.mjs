import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { dismissTeamspeak, ensureAccount, launch, promoteSession, recordFunnel, watchApi, WEB } from "./account-session.mjs";
import { driverArguments, holdLease, recordOwnership, requireOwned, reserveEvidence, seed } from "./verify-lib.mjs";

const { runDir, runId, scripts } = driverArguments("drive-unit.mjs");
const evidence = join(runDir, "evidence", "unit");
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
  await page.goto(`${WEB}/command/units`);
  await dismissTeamspeak(page);
  await page.getByRole("heading", { name: "Combat Units" }).waitFor();
  for (let i = 0; i < 20; i++) {
    const toggle = page.locator(".tree-node-collapsed .toggle-children").first();
    if (!(await toggle.count())) break;
    await toggle.click();
  }
  await page.keyboard.press("Escape");
  const taken = page.getByText(fixtures.takenName, { exact: true });
  await taken.scrollIntoViewIfNeeded();
  await taken.click();
  await page.getByText("Edit Unit").waitFor();
  const name = page.getByLabel("Unit Name");
  const opened = await name.inputValue();
  if (opened !== fixtures.takenName) throw new Error(`opened ${opened}, expected the taken unit`);
  const exists = page.waitForResponse((response) => response.url().includes("/units/exists/") && response.request().method() === "GET");
  await name.click();
  await name.fill("");
  await name.pressSequentially(fixtures.sharedName, { delay: 5 });
  await name.press("Tab");
  const existsBody = await (await exists).json();
  if (existsBody !== true) throw new Error(`unit exists check returned ${JSON.stringify(existsBody)} for the shared name`);
  await page.locator(".form-field-error.visible", { hasText: "That name is already in use" }).waitFor();
  const saved = watched.filter((call) => call.method === "PUT" && new URL(call.url).pathname === "/units");
  if (saved.length) throw new Error(`a taken name was saved: ${saved.map((call) => call.url).join(", ")}`);
  await page.screenshot({ path: join(evidence, "01-taken-name.png"), fullPage: true });
  await page.keyboard.press("Escape");
  await page.getByText(fixtures.sharedName, { exact: true }).first().click();
  await page.getByText("Edit Unit").waitFor();
  const unchanged = await page.getByLabel("Unit Name").inputValue();
  if (unchanged !== fixtures.sharedName) throw new Error(`opened ${unchanged}, expected the shared unit`);
  const unchangedErrorShown = await page.getByText("That name is already in use").isVisible().catch(() => false);
  const submit = page.getByRole("button", { name: "Submit" });
  if (await submit.isEnabled()) throw new Error("the editor enabled Submit for a shared unchanged name");
  await page.screenshot({ path: join(evidence, "02-shared-name-blocked.png"), fullPage: true });
  const result = {
    feature: "unit-name",
    pass: true,
    takenNameRefused: true,
    unchangedSharedNameSaved: false,
    unchangedErrorShown,
    reason: "A changed name that another unit has shows the taken-name error and sends no PUT. An unchanged shared name does not run that check, because the validator skips a pristine field, and Submit stays disabled because nothing changed. UpdateUnitCommandHandlerTests.Should_only_accept_a_name_another_unit_has_when_it_is_unchanged asserts the API accepts that save.",
    evidence
  };
  writeFileSync(join(evidence, "result.json"), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ feature: "unit-name", pass: true, takenNameRefused: true, unchangedSharedNameSaved: false, evidence }));
} catch (error) {
  if (page) await page.screenshot({ path: join(evidence, "failure.png"), fullPage: true }).catch(() => {});
  writeFileSync(join(evidence, "result.json"), JSON.stringify({ feature: "unit-name", pass: false, error: String(error) }, null, 2));
  console.error(String(error));
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  try { recordFunnel(runDir, scripts, runId); } catch (error) { console.error(`funnel event ids were not recorded: ${error.message}`); }
}
