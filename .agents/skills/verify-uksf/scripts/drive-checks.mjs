export async function settledForm(form, submit, { stableMs = 600, timeoutMs = 15_000 } = {}) {
  const deadline = Date.now() + timeoutMs;
  let last;
  let since = Date.now();
  while (Date.now() < deadline) {
    const classes = (await form.getAttribute("class", { timeout: timeoutMs })).split(/\s+/);
    const state = { pending: classes.includes("ng-pending"), valid: classes.includes("ng-valid"), submitEnabled: await submit.isEnabled({ timeout: timeoutMs }) };
    const seen = JSON.stringify(state);
    if (seen !== last) {
      last = seen;
      since = Date.now();
    } else if (!state.pending && Date.now() - since >= stableMs) {
      return { valid: state.valid, submitEnabled: state.submitEnabled };
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`the form did not settle within ${timeoutMs}ms, last state ${last}`);
}

export async function pushWindow({ reply, act, observe, limitMs, now = Date.now }) {
  await reply();
  const from = now();
  const remaining = (step) => {
    const elapsed = now() - from;
    if (elapsed >= limitMs) throw new Error(`${step} came ${elapsed}ms after the last lifecycle reply; only a change within ${limitMs}ms proves a push`);
    return limitMs - elapsed;
  };
  await act();
  for (const [step, locator] of Object.entries(observe)) {
    await locator.waitFor({ timeout: remaining(step) });
    remaining(step);
  }
  return now() - from;
}

export function reinstateButton(page, dischargeName) {
  const card = page.locator("mat-card").filter({ has: page.getByText(dischargeName, { exact: true }) });
  return card.getByRole("button", { name: "Reinstate", exact: true });
}

export function maskedShot(page, path, labels) {
  return page.screenshot({ path, fullPage: true, mask: labels.map((label) => page.getByLabel(label, { exact: true })) });
}
