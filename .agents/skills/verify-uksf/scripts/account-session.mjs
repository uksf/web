import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { data, recordOwnership, recordWrites } from "./verify-lib.mjs";

export function recordFunnel(runDir, scripts, runId) {
  const funnel = data(runDir, scripts, ["funnel", runId], 60_000);
  if (!funnel.ok) throw new Error(funnel.error);
  recordWrites(runDir, { funnelEvents: funnel.value.events.map((event) => event.id) });
}

export const WEB = "http://localhost:4200";
export const API = "http://localhost:5500";

export function credentials(runId) {
  return { email: `verify+${runId}@uksf-verify.invalid`, password: `Verify-${runId}-pw` };
}

export async function launch(runId) {
  const require = createRequire(join(process.cwd(), "package.json"));
  const { chromium } = require("playwright");
  const chromePath = process.env.PLAYWRIGHT_CHROME_PATH ?? (process.platform === "darwin" ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : undefined);
  const browser = await chromium.launch({ executablePath: chromePath, args: ["--headless=new", "--no-first-run", "--no-default-browser-check"] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.addInitScript((visitorId) => localStorage.setItem("uksf_visitor_id", visitorId), `verify-${runId}`);
  return { browser, page };
}

function emailBody(raw) {
  const split = raw.search(/\r?\n\r?\n/);
  const headers = raw.slice(0, split);
  const body = raw.slice(split).trim();
  if (/^content-transfer-encoding:\s*base64/im.test(headers)) return Buffer.from(body.replace(/\s+/g, ""), "base64").toString("utf8");
  if (/^content-transfer-encoding:\s*quoted-printable/im.test(headers)) return body.replace(/=\r?\n/g, "").replace(/=([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  return body;
}

async function confirmationCode(emailDir, email) {
  const deadline = Date.now() + 30_000;
  const recipient = new RegExp(`^To:.*${email.replace(/[+.]/g, "\\$&")}`, "im");
  while (Date.now() < deadline) {
    const messages = readdirSync(emailDir).filter((name) => name.endsWith(".eml")).map((name) => ({ name, modified: statSync(join(emailDir, name)).mtimeMs })).sort((a, b) => b.modified - a.modified);
    for (const { name } of messages) {
      const raw = readFileSync(join(emailDir, name), "utf8");
      if (!recipient.test(raw)) continue;
      const code = emailBody(raw).match(/\b[0-9a-f]{24}\b/);
      if (code) return code[0];
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`no confirmation email for ${email} in ${emailDir}`);
}

export function accountOf(runDir, scripts, runId, accountId) {
  const { email } = credentials(runId);
  const found = data(runDir, scripts, accountId ? ["account", email, accountId] : ["account", email], 60_000);
  if (!found.ok) throw new Error(`account lookup failed: ${found.error}`);
  return found.value;
}

export async function signUp(page, { runDir, runId, scripts }) {
  const { email, password } = credentials(runId);
  await page.goto(`${WEB}/application`);
  await page.getByText("Application to join UKSF").waitFor();
  await page.locator("app-application-info app-button", { hasText: "Next" }).last().click();
  await page.getByText("Use a password instead").click();
  await page.locator("app-application-identity input[type=email]").fill(email);
  const passwords = page.locator('app-application-identity input[autocomplete="new-password"]');
  await passwords.nth(0).fill(password);
  await passwords.nth(1).fill(password);
  await page.locator('input[autocomplete="given-name"]').fill("Verify");
  await page.locator('input[autocomplete="family-name"]').fill("Agent");
  await page.locator('input[autocomplete="bday-day"]').fill("1");
  await page.locator('input[autocomplete="bday-month"]').fill("1");
  await page.locator('input[autocomplete="bday-year"]').fill("1990");
  const nation = page.locator("app-application-identity app-dropdown input:not([hidden])").first();
  await nation.click();
  await nation.fill("United Kingdom");
  await page.locator("mat-option", { hasText: "United Kingdom" }).first().click();
  const created = page.waitForResponse((response) => response.url().endsWith("/accounts/create") && response.request().method() === "POST", { timeout: 30_000 });
  await page.locator("app-application-identity app-button", { hasText: "Next" }).locator("button").click();
  const { token } = await (await created).json();
  const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
  const accountId = claims["http://schemas.xmlsoap.org/ws/2005/05/identity/claims/sid"];
  if (!/^[0-9a-f]{24}$/.test(accountId ?? "")) throw new Error(`the create response carries no account id`);
  recordWrites(runDir, { accountId, email, confirmationCodes: [] });
  await page.getByLabel("Enter confirmation code").waitFor({ timeout: 30_000 });
  const code = await confirmationCode(join(runDir, "email"), email);
  recordWrites(runDir, { confirmationCodes: [code] });
  await page.getByLabel("Enter confirmation code").fill(code);
  await page.locator("app-application-communications").waitFor({ timeout: 30_000 });
  return { accountId, email, password };
}

async function tokenOf(page) {
  const token = await page.evaluate(() => sessionStorage.getItem("access_token") || localStorage.getItem("access_token"));
  if (!token) throw new Error("no session token for the run account");
  return token;
}

export async function promoteSession(page, runId) {
  const current = await tokenOf(page);
  const renamed = await page.request.put(`${API}/accounts/name`, {
    headers: { Authorization: `Bearer ${current}` },
    data: { firstName: "Agent", lastName: "V" }
  });
  if (!renamed.ok()) throw new Error(`the run account refresh failed: ${renamed.status()}`);
  await signIn(page, runId);
  const promoted = await tokenOf(page);
  const invalidated = await page.request.get(`${API}/data/invalidate`, {
    headers: { Authorization: `Bearer ${promoted}` },
    timeout: 90_000
  });
  if (!invalidated.ok()) throw new Error(`cache invalidate failed: ${invalidated.status()}`);
}

export async function dismissTeamspeak(page) {
  const nag = page.getByText("does not have TeamSpeak connected");
  if (!(await nag.waitFor({ timeout: 15_000 }).then(() => true).catch(() => false))) return;
  await page.getByRole("button", { name: "Cancel" }).click();
  await nag.waitFor({ state: "hidden" });
}

export async function signIn(page, runId) {
  const { email, password } = credentials(runId);
  await page.addInitScript(() => {
    if (location.pathname === "/login") {
      localStorage.removeItem("access_token");
      sessionStorage.removeItem("access_token");
    }
  });
  await page.goto(`${WEB}/login`);
  await page.locator("app-login input[type=email]").fill(email);
  await page.locator("app-login input[type=password]").fill(password);
  await page.locator("app-login app-button").filter({ hasText: /^\s*Sign in\s*$/ }).locator("button").click();
  await page.waitForURL(`${WEB}/home`, { timeout: 30_000 });
}

export async function ensureAccount(page, { runDir, runId, scripts, fresh }) {
  const existing = accountOf(runDir, scripts, runId);
  if (fresh && existing.found) throw new Error(`refusing: ${credentials(runId).email} already exists; this drive needs a new account`);
  if (!existing.found) {
    if (existing.confirmationCodes !== 0 || existing.funnelEvents !== 0) throw new Error(`refusing: confirmation codes or funnel events already exist for ${credentials(runId).email}`);
    recordOwnership(runDir, "account");
    recordOwnership(runDir, "funnel");
    return { ...(await signUp(page, { runDir, runId, scripts })), created: true };
  }
  await signIn(page, runId);
  return { accountId: existing.id, ...credentials(runId), created: false };
}

export function watchApi(page) {
  const calls = [];
  page.on("request", (request) => {
    const url = request.url();
    if (url.startsWith(API) || url.includes("steamcommunity.com") || url.includes("steampowered.com")) calls.push({ method: request.method(), url });
  });
  return calls;
}
