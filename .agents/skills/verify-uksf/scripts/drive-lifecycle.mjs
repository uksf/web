import { spawn } from "node:child_process";
import { openSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { API, credentials, ensureAccount, launch, promoteSession, recordFunnel } from "./account-session.mjs";
import { pushWindow } from "./drive-checks.mjs";
import { driverArguments, holdLease, recordOwnership, requireOwned, reserveEvidence, seed } from "./verify-lib.mjs";

const { runDir, runId, scripts } = driverArguments("drive-lifecycle.mjs");
const evidence = join(runDir, "evidence", "lifecycle");
const NEXT = "http://localhost:4300";
const webLog = join(evidence, "react-dev-server.log");
const PUSH_MS = 5_000;
const STUCK_MS = 180_000;
const run = `lifecycle-${runId}`;
const timings = {};
let sequence = 0;
let apiPort;
let web;
let browser;
let page;

async function startNext() {
  if (await fetch(NEXT).then(() => true, () => false)) throw new Error("port 4300 is in use; this driver uses only the React dev server it starts");
  web = spawn("bun", ["x", "vite", "--host", "localhost", "--port", "4300", "--strictPort"], {
    cwd: join(process.cwd(), "next"),
    env: { ...process.env, VITE_API_URL: API, NO_COLOR: "1" },
    stdio: ["ignore", openSync(webLog, "w"), "ignore"],
    detached: true,
  });
  web.unref();
  process.on("exit", stopNext);
}

function stopNext() {
  try { process.kill(-web.pid, "SIGTERM"); } catch (error) { if (error.code !== "ESRCH") throw error; }
}

async function nextReady() {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (web.exitCode !== null) throw new Error(`the React dev server exited with ${web.exitCode}; check port 4300 and next/node_modules`);
    if (readFileSync(webLog, "utf8").includes("ready in")) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("the React dev server did not report that it was ready within 60s");
}

async function send(type, pairs) {
  requireOwned(scripts, runId);
  const items = Object.entries(pairs).map(([key, value]) => `["${key}",${typeof value === "number" ? value : `"${value}"`}]`);
  const response = await fetch(`${API.replace("localhost", "127.0.0.1")}/gameservers/events`, {
    method: "POST",
    headers: { "Content-Type": "text/plain", "X-Api-Port": String(apiPort), "X-Enqueued-At": new Date().toISOString() },
    body: `["${type}",[${items.join(",")}]]`,
  });
  if (!response.ok) throw new Error(`${type} answered ${response.status}: ${await response.text()}`);
}

const report = (type, pairs) => send(type, { run, seq: ++sequence, ...pairs });
const lifecycleReply = () => page.waitForResponse((response) => response.url().endsWith("/gameservers/lifecycle") && response.ok(), { timeout: 30_000 });

async function pushed(step, act, observe) {
  timings[step] = await pushWindow({ reply: lifecycleReply, act, observe, limitMs: PUSH_MS });
}

async function signInNext() {
  const { email, password } = credentials(runId);
  await page.goto(`${NEXT}/login`);
  await page.locator('input[autocomplete^="username"], input[type=email]').first().fill(email);
  await page.locator('input[type=password]').first().fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(`${NEXT}/home`, { timeout: 30_000 });
}

holdLease(runDir);
reserveEvidence(evidence);
requireOwned(scripts, runId);
const shot = (name) => page.screenshot({ path: join(evidence, `${name}.png`), fullPage: true });
try {
  await startNext();
  await nextReady();
  ({ browser, page } = await launch(runId));
  const account = await ensureAccount(page, { runDir, runId, scripts, fresh: false });
  seed(runDir, scripts, runId, account.accountId, "prepare");
  recordOwnership(runDir, "fixtures");
  const fixtures = seed(runDir, scripts, runId, account.accountId, "apply");
  ({ apiPort } = seed(runDir, scripts, runId, account.accountId, "running"));
  await promoteSession(page, runId);
  await signInNext();

  const first = lifecycleReply();
  await page.goto(`${NEXT}/admin/lifecycle`);
  const servers = await (await first).json();
  const listed = (expected) => JSON.stringify([...document.querySelectorAll("[data-server] .lc-name b")].map((name) => name.textContent)) === expected;
  await page.waitForFunction(listed, JSON.stringify(servers.map((server) => server.name)), { timeout: PUSH_MS });
  const row = page.locator("[data-server]").filter({ hasText: fixtures.serverName });
  await row.getByText("Producers not reported by this modpack").waitFor();
  await shot("01-before-any-report");

  await pushed("phase", async () => {
    await report("lifecycle_goal", { goal: "play" });
    await report("lifecycle_phase", { goal: "play", phase: "running" });
    await report("lifecycle_producer", { id: 1, role: "server", seal: "open" });
  }, { "the running phase": row.getByText(/^running, \d+s$/), "the producer": row.getByText("#1 server", { exact: true }) });
  await shot("02-running");

  await pushed("shutdown", async () => {
    await report("lifecycle_goal", { goal: "shutdown" });
    await report("lifecycle_phase", { goal: "shutdown", phase: "ending" });
    await send("shutdown_ending", {});
  }, { "the ending phase": row.getByText(/^ending, \d+s$/), "the stop request": row.getByText(/^Stop requested /) });
  const stoppedAt = Date.now();
  if (await row.getByText("Stuck", { exact: true }).count()) throw new Error("a server that has just begun to stop is marked stuck");
  await row.locator("button.lc-r").click();
  for (const text of [run, "play:running", "shutdown:ending"]) await row.getByText(text, { exact: true }).waitFor();
  await shot("03-stopping-open");

  await row.getByText("Stuck", { exact: true }).waitFor({ timeout: STUCK_MS + 60_000 });
  timings.stuck = Date.now() - stoppedAt;
  if (timings.stuck < STUCK_MS - 5_000) throw new Error(`marked stuck after ${timings.stuck}ms`);
  await shot("04-stuck");
  await page.setViewportSize({ width: 375, height: 812 });
  await page.locator(".lc-card.stuck").filter({ hasText: fixtures.serverName }).scrollIntoViewIfNeeded();
  await shot("05-stuck-phone");

  const result = { feature: "server-lifecycle", pass: true, servers: servers.length, timingsMs: timings, evidence };
  writeFileSync(join(evidence, "result.json"), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
} catch (error) {
  if (page) await shot("failure").catch(() => {});
  writeFileSync(join(evidence, "result.json"), JSON.stringify({ feature: "server-lifecycle", pass: false, timingsMs: timings, error: String(error) }, null, 2));
  console.error(String(error));
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  try { recordFunnel(runDir, scripts, runId); } catch (error) { console.error(`funnel event ids were not recorded: ${error.message}`); }
}
