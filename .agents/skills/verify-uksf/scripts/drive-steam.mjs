import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { dismissTeamspeak, ensureAccount, launch, promoteSession, recordFunnel, watchApi, WEB } from "./account-session.mjs";
import { driverArguments, holdLease, recordFixtures, recordOwnership, requireOwned, reserveEvidence, seed } from "./verify-lib.mjs";

const expectAt = process.argv.indexOf("--expect");
const expect = expectAt < 0 ? "post" : process.argv[expectAt + 1];
if (expect !== "post" && expect !== "get") {
  console.error("usage: drive-steam.mjs <run-dir> <run-id> <scripts-dir> [--expect post|get]");
  process.exit(2);
}

const { runDir, runId, scripts } = driverArguments("drive-steam.mjs");
const evidence = join(runDir, "evidence", "steam");
const steps = [];
let page;
let browser;

async function shot(name) {
  const path = join(evidence, `${String(steps.length + 1).padStart(2, "0")}-${name}.png`);
  await page.screenshot({ path, fullPage: true });
  steps.push({ step: name, url: page.url(), screenshot: path });
}

async function connect(label, applicationPath) {
  const started = page.waitForRequest((request) => /\/steamconnection(?:\/application|\/start)?$/.test(new URL(request.url()).pathname), { timeout: 30_000 }).catch((error) => error);
  await page.getByRole("button", { name: "Connect Steam" }).click();
  await page.getByText("steamcommunity.com").waitFor();
  await page.getByRole("button", { name: "Continue" }).click();
  const request = await started;
  if (request instanceof Error) throw request;
  const path = new URL(request.url()).pathname;
  const method = request.method();
  if (expect === "post") {
    if (method !== "POST" || path !== "/steamconnection/start") throw new Error(`${label}: expected POST /steamconnection/start, saw ${method} ${path}`);
    if (watched.some((call) => call.method === "GET" && /\/steamconnection$|\/steamconnection\/application$/.test(new URL(call.url).pathname))) throw new Error(`${label}: the page also called the old GET start`);
  } else if (method !== "GET" || path !== applicationPath) {
    throw new Error(`${label}: expected GET ${applicationPath}, saw ${method} ${path}`);
  }
  await page.waitForURL(/steamcommunity\.com|steampowered\.com/, { timeout: 30_000 });
  if (expect === "post") {
    const challenge = watched.find((call) => call.method === "GET" && /\/steamconnection\/challenge\/[^/]+$/.test(new URL(call.url).pathname));
    if (!challenge) throw new Error(`${label}: POST /steamconnection/start did not open a challenge`);
    recordFixtures(runDir, { steamLinks: [new URL(challenge.url).pathname.split("/").pop()] });
  }
  await shot(`${label}-steam`);
  return { method, path, url: page.url() };
}

holdLease(runDir);
reserveEvidence(evidence);
requireOwned(scripts, runId);
let watched = [];
try {
  ({ browser, page } = await launch(runId));
  watched = watchApi(page);
  const account = await ensureAccount(page, { runDir, runId, scripts, fresh: true });
  await page.goto(`${WEB}/application?steamid=fail`);
  await page.getByText("Steam failed to connect").waitFor();
  await shot("application-fail");
  seed(runDir, scripts, runId, account.accountId, "prepare");
  recordOwnership(runDir, "fixtures");
  seed(runDir, scripts, runId, account.accountId, "apply");
  await promoteSession(page, runId);
  await page.goto(`${WEB}/profile`);
  await dismissTeamspeak(page);
  await page.getByRole("button", { name: "Connect Steam" }).waitFor();
  await shot("profile");
  const profile = await connect("profile", "/steamconnection");
  await page.goto(`${WEB}/profile?steamid=fail`);
  await page.getByText("Steam failed to connect").waitFor();
  await shot("profile-fail");
  const result = {
    feature: "steam-link",
    pass: true,
    expect,
    profile,
    applicationNotDriven: "Communications stays on TeamSpeak until the account has a TeamSpeak identity. POST /accounts/verify/comms sets TeamSpeak, Steam, and Discord together, so the application Steam button is not reached.",
    evidence,
    steps
  };
  writeFileSync(join(evidence, "result.json"), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ feature: "steam-link", pass: true, expect, evidence }));
} catch (error) {
  if (page) await shot("failure").catch(() => {});
  writeFileSync(join(evidence, "result.json"), JSON.stringify({ feature: "steam-link", pass: false, expect, error: String(error), calls: watched, steps }, null, 2));
  console.error(String(error));
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  try {
    recordFunnel(runDir, scripts, runId);
  } catch (error) {
    console.error(`funnel event ids were not recorded: ${error.message}`);
  }
}
