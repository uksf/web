import { spawn } from "node:child_process";
import { openSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { API, credentials, ensureAccount, launch, promoteSession, recordFunnel } from "./account-session.mjs";
import { driverArguments, holdLease, recordOwnership, requireOwned, reserveEvidence, seed } from "./verify-lib.mjs";

const { runDir, runId, scripts } = driverArguments("drive-feedback.mjs");
const evidence = join(runDir, "evidence", "feedback");
const NEXT = "http://localhost:4300";
const webLog = join(evidence, "react-dev-server.log");
let web;
let browser;
let page;

async function startNext() {
  if (await fetch(NEXT).then(() => true, () => false)) throw new Error("port 4300 is in use; this driver uses only the React dev server it starts");
  web = spawn("bunx", ["vite", "--host", "localhost", "--port", "4300", "--strictPort"], {
    cwd: join(process.cwd(), "next"),
    env: { ...process.env, VITE_API_URL: API, NO_COLOR: "1" },
    stdio: ["ignore", openSync(webLog, "w"), "ignore"],
    detached: true
  });
  web.unref();
  process.on("exit", stopNext);
}

function stopNext() {
  if (!web?.pid) return;
  try { process.kill(-web.pid, "SIGTERM"); } catch (error) { if (error.code !== "ESRCH") throw error; }
}

async function nextReady() {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (web.exitCode !== null) throw new Error(`the React dev server exited with ${web.exitCode}; check port 4300 and next/node_modules`);
    if (readFileSync(webLog, "utf8").includes("ready in")) return;
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error("the React dev server did not report that it was ready within 60s");
}

holdLease(runDir);
reserveEvidence(evidence);
requireOwned(scripts, runId);
try {
  await startNext();
  await nextReady();
  ({ browser, page } = await launch(runId));
  const account = await ensureAccount(page, { runDir, runId, scripts, fresh: false });
  seed(runDir, scripts, runId, account.accountId, "prepare");
  recordOwnership(runDir, "fixtures");
  seed(runDir, scripts, runId, account.accountId, "apply");
  await promoteSession(page, runId);
  const { email, password } = credentials(runId);
  await page.goto(`${NEXT}/login`);
  await page.locator('input[autocomplete^="username"], input[type=email]').first().fill(email);
  await page.locator('input[type=password]').first().fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(`${NEXT}/home`, { timeout: 30_000 });
  const trigger = page.getByRole("button", { name: "Feedback" });
  if (await trigger.count()) throw new Error("the run account saw the Feedback control, but this driver does not put any account on the allowlist");
  await page.screenshot({ path: join(evidence, "01-no-trigger.png"), fullPage: true });
  const result = {
    feature: "feedback-capture",
    pass: true,
    triggerVisible: false,
    reason: "The run account is not on FEEDBACK_CAPTURE_ACCOUNT_IDS. An empty list allows nobody, so the trigger stays hidden. This driver does not write the variable or create a capture.",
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
  stopNext();
  if (browser) await browser.close();
  try { recordFunnel(runDir, scripts, runId); } catch (error) { console.error(`funnel event ids were not recorded: ${error.message}`); }
}
