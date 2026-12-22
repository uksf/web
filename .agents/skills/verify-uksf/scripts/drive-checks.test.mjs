import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, beforeEach, test } from "node:test";
import { join } from "node:path";
import { maskedShot, pushWindow, reinstateButton, settledForm } from "./drive-checks.mjs";

const { chromium } = createRequire(join(process.cwd(), "package.json"))("playwright");
let browser;
let page;
before(async () => {
  browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROME_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROME_PATH } : {}) });
});
beforeEach(async () => {
  await page?.close();
  page = await browser.newPage();
});
after(() => browser?.close());

const formPage = (steps) => page.setContent(`<form class="ng-pending"></form><button disabled>Submit</button><script>
  for (const [ms, state, enabled] of ${JSON.stringify(steps)}) setTimeout(() => {
    document.querySelector("form").className = state;
    document.querySelector("button").disabled = !enabled;
  }, ms);
</script>`);
const settle = (options) => settledForm(page.locator("form"), page.getByRole("button", { name: "Submit", exact: true }), options);

test("a form is read after its validators finish, not while they run", async () => {
  await formPage([[250, "ng-valid", true]]);
  assert.deepEqual(await settle(), { valid: true, submitEnabled: true });
});

test("a form whose validators finish late is still read at the end", async () => {
  await formPage([[1500, "ng-valid", true]]);
  assert.deepEqual(await settle(), { valid: true, submitEnabled: true });
});

test("a refused value settles as invalid with Submit disabled", async () => {
  await formPage([[250, "ng-invalid", false]]);
  assert.deepEqual(await settle(), { valid: false, submitEnabled: false });
});

test("a form that never leaves pending is an error, not a result", async () => {
  await formPage([]);
  await assert.rejects(settle({ timeoutMs: 1000 }), /did not settle within 1000ms.*"pending":true/);
});

const steps = {
  phase: { "the running phase": "running" },
  producer: { "the running phase": "running", "the producer": "#1 server" },
  shutdown: { "the ending phase": "ending", "the stop request": "Stop requested" },
};
const show = (text, ms) => page.evaluate(([text, ms]) => { setTimeout(() => document.body.append(Object.assign(document.createElement("p"), { textContent: text })), ms); }, [text, ms]);
const observed = (texts) => Object.fromEntries(Object.entries(texts).map(([step, text]) => [step, page.getByText(text, { exact: true })]));

for (const [name, texts] of Object.entries(steps)) {
  test(`${name}: a change pushed inside the limit passes`, async () => {
    const elapsed = await pushWindow({ reply: async () => {}, act: async () => { for (const text of Object.values(texts)) await show(text, 100); }, observe: observed(texts), limitMs: 1000 });
    assert.ok(elapsed >= 100 && elapsed < 1000, `took ${elapsed}ms`);
  });

  test(`${name}: a last text that only the poll brings fails`, async () => {
    const all = Object.values(texts);
    const act = async () => { for (const text of all) await show(text, text === all.at(-1) ? 2000 : 0); };
    await assert.rejects(pushWindow({ reply: async () => {}, act, observe: observed(texts), limitMs: 1000 }), /Timeout/);
  });

  test(`${name}: posts that use up the limit fail even when the page already shows the change`, async () => {
    let clock = 0;
    const act = async () => { for (const text of Object.values(texts)) await show(text, 0); clock = 6000; };
    await assert.rejects(pushWindow({ reply: async () => {}, act, observe: observed(texts), limitMs: 5000, now: () => clock }), new RegExp(`${Object.keys(texts)[0]} came 6000ms after`));
  });
}

const card = (name, button) => `<mat-card><p>${name}</p>${button ? `<button>${button}</button>` : ""}</mat-card>`;
for (const [title, button, count] of [["direct Reinstate", "Reinstate", 1], ["Request Reinstate only", "Request Reinstate", 0], ["neither button", "", 0]]) {
  test(`${title}: ${count} match in the seeded card, with a Reinstate in another card`, async () => {
    await page.setContent(card("Verify run", button) + card("Verify run two", "Reinstate"));
    assert.equal(await reinstateButton(page, "Verify run").count(), count);
  });
}

test("a masked screenshot is the same whatever the two passwords are", async () => {
  await page.setContent(`<label>Server Password<input></label><label>Admin Password<input></label><label>Name<input></label>`);
  const shot = async (server, admin, name) => {
    await page.getByLabel("Server Password").fill(server);
    await page.getByLabel("Admin Password").fill(admin);
    await page.getByLabel("Name").fill(name);
    await page.getByLabel("Name").blur();
    return maskedShot(page, undefined, ["Server Password", "Admin Password"]);
  };
  const first = await shot("entry-one", "admin-one", "server");
  assert.ok(first.equals(await shot("two", "a-longer-admin-two", "server")), "a password changed the masked screenshot");
  assert.ok(!first.equals(await shot("two", "a-longer-admin-two", "other")), "the mask hides more than the passwords");
});
