import { test, expect, type Page, type Browser } from "@playwright/test";
import { ADM, REC, SUP, SHOTS, signIn, watchConsole } from "./helpers";

// F3 WhatsApp agent, against the local development backend. Dummy data only:
//   python e2e/fixtures/make_whatsapp.py --hospital <demo id> --reset     (4 not-sent rows + 1 raised alert)
//   python e2e/fixtures/make_whatsapp.py --hospital <other id> --reset    (the same in another hospital)
//   python e2e/fixtures/make_whatsapp.py --sandbox                        (a NEW disposable hospital)
// Steps that cannot be undone through the API (template registration, contact
// link, desk consent) run ONLY in the disposable sandbox hospital. Safety-critical
// wording is never approved: approval is tested with the non-safety key "greeting".
const SBX_ADM = process.env.E2E_SANDBOX_ADMIN_TOKEN ?? "";
const SBX_SUP = process.env.E2E_SANDBOX_SUPERVISOR_TOKEN ?? "";
const SBX_MR = process.env.E2E_SANDBOX_MR ?? "";
const OTHER_UNSENT = process.env.E2E_OTHER_UNSENT ?? "";
const OTHER_CONV = process.env.E2E_OTHER_CONVERSATION ?? "";
const OTHER_HOSPITAL = process.env.E2E_OTHER_HOSPITAL ?? "0cca0088-011a-41f7-908e-199979912798";
const BACKEND = process.env.E2E_BACKEND_URL ?? "http://127.0.0.1:8000";
const EXPECTED = /status of (403|404|409|422)/; // refusals these tests cause on purpose
const CONTACT_READ = /\/api\/bff\/whatsapp\/conversations\/[0-9a-f-]{36}\/contact$/;
const SAFETY = ["emergency", "self_harm", "clinical_boundary"];

test.describe.configure({ mode: "serial" });
test.skip(!REC || !SUP || !ADM || !SBX_ADM || !SBX_SUP || !SBX_MR, "demo and sandbox tokens needed (see README)");

async function shot(page: Page, name: string, full = true) {
  if (full) {
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    const vp = page.viewportSize()!;
    if (h > vp.height) await page.setViewportSize({ width: vp.width, height: h }); // whole page, no height cap
    await page.screenshot({ animations: "disabled", path: `${SHOTS}/${name}.png` });
    await page.setViewportSize(vp);
  } else {
    await page.screenshot({ animations: "disabled", path: `${SHOTS}/${name}.png` });
  }
}
type Json = Record<string, unknown>;
async function bff(page: Page, method: string, path: string, body?: unknown): Promise<{ status: number; body: Json & Json[] }> {
  return page.evaluate(async ([m, p, b]) => {
    const r = await fetch(`/api/bff${p}`, { method: m as string, headers: { "x-medicore-csrf": "1", "content-type": "application/json" }, body: b === undefined ? undefined : JSON.stringify(b) });
    let j: unknown = null; try { j = await r.json(); } catch { /* empty */ }
    return { status: r.status, body: j as never };
  }, [method, path, body] as const);
}
async function tab(page: Page, name: string) {
  await page.getByRole("tab", { name }).click();
  await expect(page.getByRole("tab", { name })).toHaveAttribute("aria-selected", "true");
}
async function newPage(browser: Browser, token: string, locale = "en") {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const p = await ctx.newPage();
  await signIn(p, token, locale);
  return p;
}
const noPhoneNumbers = async (page: Page) => expect(await page.locator("main").innerText()).not.toMatch(/03\d{2}[- ]?\d{7}/);

test("overview: real counts, readiness, locked switches (button disabled and BFF refuses)", async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, ADM);
  await page.goto("/en/whatsapp");
  await expect(page.getByRole("heading", { name: "WhatsApp agent", level: 1 })).toBeVisible();
  await expect(page.getByText(/is locked in this dashboard. Nothing on this screen sends a message/)).toBeVisible();
  const unsent = await bff(page, "GET", "/whatsapp/unsent?limit=500");
  const alerts = await bff(page, "GET", "/whatsapp/alerts");
  const readiness = await bff(page, "GET", "/whatsapp/readiness");
  await expect(page.getByTestId("kpi-unsent")).toHaveText(String(unsent.body.length));
  await expect(page.getByTestId("kpi-alerts")).toHaveText(String(alerts.body.length));
  expect(readiness.body.ready).toBe(false);
  await expect(page.getByText(`${(readiness.body.missing as unknown[]).length} safety wordings still need approval`)).toBeVisible();
  for (const k of SAFETY) await expect(page.getByRole("main").getByText(k, { exact: true })).toBeVisible();
  const lock = page.getByRole("button", { name: /Turn sending on · Locked/ });
  await expect(lock).toBeDisabled();
  for (const p of ["/whatsapp/sending/enable", "/whatsapp/reminders/enable"]) {
    const r = await bff(page, "POST", p, {});
    expect(r.status, p).toBe(403);
    expect((r.body.detail as Json).code).toBe("switch_locked_by_frontend");
  }
  const fb = await bff(page, "POST", "/whatsapp/reminders/english-fallback", { enabled: true });
  expect(fb.status).toBe(403);
  const sending = await bff(page, "GET", "/whatsapp/sending");
  expect(sending.body.enabled).toBe(false);
  await expect(page.getByRole("complementary").or(page.locator("aside")).getByText("Off").first()).toBeVisible();
  await shot(page, "F3-01-overview-en");
  expect(problems.filter((p) => !EXPECTED.test(p))).toEqual([]);
});

test("receptionist: only the Not sent list, no staff actions; backend refuses supervisor routes", async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, REC);
  await page.goto("/en/whatsapp");
  await expect(page.getByRole("tab")).toHaveCount(1);
  await expect(page.getByRole("tab", { name: "Not sent" })).toHaveAttribute("aria-selected", "true");
  const api = await bff(page, "GET", "/whatsapp/unsent?limit=500");
  await expect(page.getByTestId("unsent-table").locator("tbody tr")).toHaveCount(api.body.length);
  await expect(page.getByTestId("unsent-counts")).toContainText(`${api.body.length} shown`);
  await expect(page.getByRole("button", { name: "Acknowledge" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Contact" })).toHaveCount(0);
  await noPhoneNumbers(page);
  for (const [m, p] of [["GET", "/whatsapp/sending"], ["GET", "/whatsapp/wording"], ["GET", "/whatsapp/alerts"], ["POST", `/whatsapp/unsent/${api.body[0].id}/acknowledge`]] as const) {
    expect((await bff(page, m, p)).status, `${m} ${p}`).toBe(403);
  }
  await shot(page, "F3-02-not-sent-receptionist-en");
  expect(problems.filter((p) => !EXPECTED.test(p))).toEqual([]);
});

test("supervisor: filter, acknowledge with confirmation, skipped replies, alerts; read-only wording, templates and timing", async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, SUP);
  await page.goto("/en/whatsapp?tab=unsent");
  const table = page.getByTestId("unsent-table");
  const before = await bff(page, "GET", "/whatsapp/unsent?limit=500");
  await expect(table.locator("tbody tr")).toHaveCount(before.body.length);
  await page.getByLabel("Status").selectOption("failed");
  const failed = await bff(page, "GET", "/whatsapp/unsent?status=failed&limit=500");
  await expect(table.locator("tbody tr")).toHaveCount(failed.body.length);
  await expect(table.getByText("Meta could not deliver it")).toBeVisible();
  await shot(page, "F3-03-not-sent-filtered-en", false);
  await page.getByLabel("Status").selectOption("");
  const first = table.locator("tbody tr").first();
  const id = await first.getAttribute("data-row");
  await first.getByRole("button", { name: "Acknowledge" }).click();
  const dlg = page.getByRole("alertdialog", { name: "Acknowledge this message?" });
  await expect(dlg).toBeVisible();
  await shot(page, "F3-04-acknowledge-confirm-en", false);
  await dlg.getByRole("button", { name: "Acknowledge" }).click();
  await expect(page.getByText(/Acknowledged\./)).toBeVisible();
  await expect(table.locator(`tr[data-row="${id}"]`)).toHaveCount(0);
  await page.getByLabel("Show acknowledged").check();
  await expect(table.locator(`tr[data-row="${id}"]`)).toContainText("Yes, by dev-sup-1");
  await page.getByRole("radio", { name: "Skipped replies" }).click();
  const skipped = await bff(page, "GET", "/whatsapp/skipped-replies?limit=500");
  await expect(page.getByTestId("skipped-list").locator("li")).toHaveCount(skipped.body.length);

  await tab(page, "Alerts");
  const list = page.getByTestId("alerts-list");
  await expect(list.locator("li")).toHaveCount(1);
  await expect(list).toContainText("Business account does not match");
  await shot(page, "F3-05-alerts-en", false);
  await list.getByRole("button", { name: "Acknowledge" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Acknowledge" }).click();
  await expect(page.getByText("Alert acknowledged.")).toBeVisible();
  await expect(page.getByText("No raised alerts.")).toBeVisible();

  await tab(page, "Wording");
  await expect(page.getByText("Only an admin can approve or withdraw wording.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Approve" })).toHaveCount(0);
  const w = await bff(page, "GET", "/whatsapp/wording");
  const g = (w.body as Json[]).find((x) => x.wording_key === "greeting" && x.language === "en")!;
  expect((await bff(page, "POST", "/whatsapp/wording/approve", { wording_key: "greeting", language: "en", version: g.current_version })).status).toBe(403);
  await tab(page, "Templates");
  await expect(page.getByRole("button", { name: "Record Meta approval" })).toHaveCount(0);
  await tab(page, "Reminders");
  await expect(page.getByLabel("Evening reminder time")).toBeDisabled();
  await expect(page.getByRole("button", { name: /Turn reminders on · Locked/ })).toBeDisabled();
  await expect(page.getByRole("button", { name: /Turn English fallback on · Locked/ })).toBeDisabled();
  expect((await bff(page, "PUT", "/whatsapp/reminders/timing", { evening_time: "17:00", quiet_start: "21:00", quiet_end: "08:00" })).status).toBe(403);
  expect(problems.filter((p) => !EXPECTED.test(p))).toEqual([]);
});

test("contact panel: nothing is read until 'Show contact'; no phone number shown (demo hospital, read only)", async ({ page }) => {
  const reads: string[] = [];
  page.on("request", (r) => { if (CONTACT_READ.test(new URL(r.url()).pathname)) reads.push(r.url()); });
  await signIn(page, SUP);
  await page.goto("/en/whatsapp?tab=unsent");
  await page.getByLabel("Show acknowledged").check();
  await expect(page.getByTestId("unsent-table").locator("tbody tr").first()).toBeVisible();
  await page.waitForTimeout(500);
  expect(reads).toHaveLength(0);
  await page.getByTestId("unsent-table").locator("tbody tr").first().getByRole("button", { name: "Contact" }).click();
  const sheet = page.getByRole("dialog", { name: "Contact and consent" });
  await expect(sheet.getByRole("button", { name: "Show contact" })).toBeVisible();
  expect(reads).toHaveLength(0);
  await sheet.getByRole("button", { name: "Show contact" }).click();
  await expect(sheet.getByText("Phone number")).toBeVisible();
  expect(reads).toHaveLength(1);
  await expect(sheet.getByRole("button", { name: "Link to patient" })).toBeVisible();
  expect(await sheet.innerText()).not.toMatch(/03\d{2}[- ]?\d{7}/);
  await shot(page, "F3-06-contact-panel-en", false);
});

test("admin (disposable sandbox hospital): approve and withdraw ONE non-safety wording; legal and version checks", async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, SBX_ADM);
  await page.goto("/en/whatsapp?tab=wording");
  const readyBefore = (await bff(page, "GET", "/whatsapp/readiness")).body;
  const card = page.locator('[data-wording-key="greeting"]');
  const row = card.locator('[data-wording="greeting:en"]');
  await row.getByRole("button", { name: "Approve" }).click();
  const dlg = page.getByRole("alertdialog", { name: "Approve this wording?" });
  await expect(dlg.getByText("DRAFT, not approved for real patient use")).toBeVisible();
  await shot(page, "F3-07-wording-approve-confirm-en", false);
  await dlg.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText(/greeting · English · Approved\./)).toBeVisible();
  await expect(row.getByText(/Approved by e2e-admin/)).toBeVisible();
  // readiness is unchanged: only safety-critical wording counts, and none was approved
  expect((await bff(page, "GET", "/whatsapp/readiness")).body).toEqual(readyBefore);
  await shot(page, "F3-08-wording-en");
  await row.getByRole("button", { name: "Withdraw" }).click();
  await page.getByRole("alertdialog", { name: "Withdraw this approval?" }).getByRole("button", { name: "Withdraw" }).click();
  await expect(page.getByText(/greeting · English · Approval withdrawn\./)).toBeVisible();
  await expect(row.getByText("Not approved")).toBeVisible();

  // wording that needs legal review: the box is required (checked here, then cancelled: nothing is approved)
  await page.locator('[data-wording="optin_question:en"]').getByRole("button", { name: "Approve" }).click();
  const legal = page.getByRole("alertdialog", { name: "Approve this wording?" });
  await legal.getByRole("button", { name: "Approve" }).click();
  await expect(legal.getByRole("alert")).toHaveText("Tick the legal review box first.");
  await legal.getByRole("button", { name: "Cancel" }).click();
  // the backend's own checks, straight through the BFF (both refused, nothing written)
  const w = (await bff(page, "GET", "/whatsapp/wording")).body as Json[];
  const oq = w.find((x) => x.wording_key === "optin_question" && x.language === "en")!;
  const noLegal = await bff(page, "POST", "/whatsapp/wording/approve", { wording_key: "optin_question", language: "en", version: oq.current_version, legal_review_confirmed: false });
  expect([noLegal.status, (noLegal.body.detail as Json).code]).toEqual([422, "legal_review_required"]);
  const stale = await bff(page, "POST", "/whatsapp/wording/approve", { wording_key: "greeting", language: "en", version: "0".repeat(64) });
  expect([stale.status, (stale.body.detail as Json).code]).toEqual([409, "version_changed"]);
  // safety-critical wording is never approved by these tests
  const after = (await bff(page, "GET", "/whatsapp/wording")).body as Json[];
  expect(after.filter((x) => x.approved)).toEqual([]);
  expect(problems.filter((p) => !EXPECTED.test(p))).toEqual([]);
});

test("admin (sandbox): record a Meta approval, then a Meta status that switches it off", async ({ page }) => {
  await signIn(page, SBX_ADM);
  await page.goto("/en/whatsapp?tab=templates");
  const row = page.locator('[data-template="appointment_reminder:en"]');
  await row.getByRole("button", { name: "Record Meta approval" }).click();
  const dlg = page.getByRole("alertdialog", { name: "Record that Meta approved this template?" });
  await expect(dlg.getByText("This cannot be undone from the dashboard.")).toBeVisible();
  await dlg.getByLabel("Meta template name").fill("Bad Name");
  await expect(dlg.getByText("Meta template names use a-z, 0-9 and _ only.")).toBeVisible();
  await dlg.getByLabel("Meta template name").fill("appointment_reminder");
  await dlg.getByRole("button", { name: "Record approval" }).click();
  await expect(dlg.getByRole("alert")).toHaveText("Tick the confirmation first.");
  await dlg.getByRole("checkbox", { name: "I confirm Meta approved exactly this text" }).check();
  await shot(page, "F3-09-template-register-confirm-en", false);
  await dlg.getByRole("button", { name: "Record approval" }).click();
  await expect(page.getByText("Appointment reminder · English · Meta approval recorded.")).toBeVisible();
  await expect(row.getByText("Approved by Meta")).toBeVisible();
  await expect(row.getByRole("button", { name: "Record Meta approval" })).toHaveCount(0);
  await row.getByRole("button", { name: "Record Meta status" }).click();
  const st = page.getByRole("alertdialog", { name: "Record a status Meta showed?" });
  await st.getByLabel("What Meta showed").selectOption("PAUSED");
  await st.getByRole("button", { name: "Record and switch off" }).click();
  await expect(page.getByText("Recorded. Templates switched off: 1.")).toBeVisible();
  await expect(row.getByText("Not usable: Paused")).toBeVisible();
  await shot(page, "F3-10-templates-en");
});

test("admin (sandbox): reminder timing with validation, restored; pause sending and reminders keeps both off", async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, SBX_ADM);
  await page.goto("/en/whatsapp?tab=reminders");
  const evening = page.getByLabel("Evening reminder time");
  await expect(evening).toHaveValue("18:00");
  await evening.fill("22:30");
  await expect(page.getByText("The reminder time must be outside quiet hours.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save timing" })).toBeDisabled();
  const bad = await bff(page, "PUT", "/whatsapp/reminders/timing", { evening_time: "22:30", quiet_start: "21:00", quiet_end: "08:00" });
  expect([bad.status, (bad.body.detail as Json).code]).toEqual([422, "evening_in_quiet_hours"]);
  await evening.fill("17:30");
  await page.getByRole("button", { name: "Save timing" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Reminder 17:30, quiet hours 21:00 to 08:00");
  await page.getByRole("alertdialog").getByRole("button", { name: "Save timing" }).click();
  await expect(page.getByText("Timing saved.")).toBeVisible();
  await expect.poll(async () => (await bff(page, "GET", "/whatsapp/reminders")).body.evening_time).toBe("17:30");
  await shot(page, "F3-11-reminders-en");
  await evening.fill("18:00");
  await page.getByRole("button", { name: "Save timing" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Save timing" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(page.getByText("Timing saved.")).toBeVisible();
  await expect.poll(async () => (await bff(page, "GET", "/whatsapp/reminders")).body.evening_time).toBe("18:00");

  await page.getByRole("button", { name: "Pause reminders" }).click();
  const pr = page.getByRole("alertdialog", { name: "Pause reminders?" });
  await expect(pr.getByText(/already off/)).toBeVisible();
  await pr.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByText(/Paused\. Reason recorded/)).toBeVisible();
  await tab(page, "Overview");
  await page.getByRole("button", { name: "Pause sending" }).click();
  const ps = page.getByRole("alertdialog", { name: "Pause WhatsApp sending?" });
  await ps.getByLabel("Reason").selectOption("maintenance");
  await ps.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByText("Paused. Reason recorded: Maintenance.")).toBeVisible();
  await expect(page.getByText("· Maintenance")).toBeVisible();
  const s = (await bff(page, "GET", "/whatsapp/sending")).body;
  const r = (await bff(page, "GET", "/whatsapp/reminders")).body;
  expect([s.enabled, s.changed_by, s.reason, r.enabled, r.sending_enabled]).toEqual([false, "e2e-admin", "maintenance", false, false]);
  expect(problems.filter((p) => !EXPECTED.test(p))).toEqual([]);
});

test("supervisor (sandbox): link a contact to the patient, then desk opt-in and opt-out, each confirmed in person", async ({ page }) => {
  await signIn(page, SBX_SUP);
  await page.goto("/en/whatsapp?tab=unsent");
  await page.getByTestId("unsent-table").locator("tbody tr").first().getByRole("button", { name: "Contact" }).click();
  const sheet = page.getByRole("dialog", { name: "Contact and consent" });
  await sheet.getByRole("button", { name: "Show contact" }).click();
  await expect(sheet.getByText("Not linked to a patient")).toBeVisible();
  await sheet.getByRole("button", { name: "Link to patient" }).click();
  await sheet.locator("#patient-q").fill(SBX_MR);
  await sheet.getByRole("button", { name: "Search" }).click();
  await sheet.getByRole("button", { name: "Choose" }).first().click();
  const link = page.getByRole("alertdialog", { name: "Link this WhatsApp contact to this patient?" });
  await expect(link).toContainText(SBX_MR);
  await expect(link.getByText("This cannot be undone from the dashboard.")).toBeVisible();
  await link.getByRole("button", { name: "Link contact" }).click();
  await expect(link.getByRole("alert")).toHaveText("Tick the box first.");
  await link.getByRole("checkbox").check();
  await shot(page, "F3-12-link-confirm-en", false);
  await link.getByRole("button", { name: "Link contact" }).click();
  await expect(sheet.getByText("Contact linked.")).toBeVisible();
  await expect(sheet.getByText("Linked to a patient")).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Link to patient" })).toHaveCount(0);

  await sheet.getByRole("button", { name: "Record reminder opt-in" }).click();
  const optin = page.getByRole("alertdialog", { name: "Record desk consent for reminders?" });
  await expect(optin.getByText("DRAFT, not approved for real patient use")).toBeVisible();
  await optin.getByLabel("Language for reminder templates").selectOption("ur");
  await optin.getByRole("checkbox").check();
  await shot(page, "F3-13-desk-consent-confirm-en", false);
  await optin.getByRole("button", { name: "Record" }).click();
  await expect(sheet.getByText("Recorded.")).toBeVisible();
  await expect(sheet.getByText("Reminders opted in")).toBeVisible();
  await sheet.getByRole("button", { name: "Record opt-out" }).click();
  const out = page.getByRole("alertdialog", { name: "Record that the patient opted out?" });
  await out.getByRole("checkbox").check();
  await out.getByRole("button", { name: "Record" }).click();
  await expect(sheet.getByText("Opted out")).toBeVisible();
  await shot(page, "F3-14-contact-after-en", false);
  // Recording consent never turns sending or reminders on.
  const s = (await bff(page, "GET", "/whatsapp/sending")).body;
  expect(s.enabled).toBe(false);
});

test("tenant isolation: other hospital's rows, alerts and chats are not reachable", async ({ page, request }) => {
  await signIn(page, SUP);
  await page.goto("/en/whatsapp?tab=unsent");
  const mine = (await bff(page, "GET", "/whatsapp/unsent?include_acknowledged=true&limit=500")).body as Json[];
  if (OTHER_UNSENT) {
    expect(mine.map((r) => r.id)).not.toContain(OTHER_UNSENT);
    expect((await bff(page, "POST", `/whatsapp/unsent/${OTHER_UNSENT}/acknowledge`)).status).toBe(404);
  }
  if (OTHER_CONV) expect((await bff(page, "GET", `/whatsapp/conversations/${OTHER_CONV}/contact`)).status).toBe(404);
  const alerts = (await bff(page, "GET", "/whatsapp/alerts?include_acknowledged=true")).body as Json[];
  expect(alerts.every((a) => a.phone_number_id !== "demo-wa-phone-number-id-karachi")).toBe(true);
  expect((await bff(page, "GET", "/whatsapp/conversations/not-a-uuid/contact")).status).toBe(404);
  const direct = await request.get(`${BACKEND}/api/v1/hospitals/${OTHER_HOSPITAL}/whatsapp/unsent`, { headers: { authorization: `Bearer ${SUP}` } });
  expect(direct.status()).toBe(403);
});

test("handover detail (F2) shows the consent actions to supervisors only, after 'Check'", async ({ page, browser }) => {
  await signIn(page, SUP);
  await page.goto("/en/handovers");
  await page.locator("tbody tr").first().getByRole("button", { name: /Open handover/ }).click();
  const d = page.getByRole("dialog", { name: /Handover #/ });
  await expect(d.getByRole("button", { name: "Link to patient" })).toHaveCount(0);
  await d.getByRole("button", { name: /Check/ }).click();
  await expect(d.getByRole("button", { name: "Link to patient" })).toBeVisible();
  await shot(page, "F3-15-handover-consent-en", false);
  const rec = await newPage(browser, REC);
  await rec.goto("/en/handovers");
  await rec.locator("tbody tr").first().getByRole("button", { name: /Open handover/ }).click();
  await expect(rec.getByRole("dialog").getByRole("button", { name: "Link to patient" })).toHaveCount(0);
  await rec.context().close();
});

test("phone and tablet layouts, every tab", async ({ page }) => {
  await signIn(page, ADM);
  for (const [w, h] of [[390, 844], [820, 1180]] as const) {
    await page.setViewportSize({ width: w, height: h });
    for (const t of ["overview", "unsent", "wording", "templates", "reminders", "alerts"]) {
      await page.goto(`/en/whatsapp?tab=${t}`);
      await expect(page.getByRole("tab", { selected: true })).toBeVisible();
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(overflow, `${w}px ${t}: no sideways scrolling`).toBe(false);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/whatsapp?tab=unsent");
  await expect(page.getByTestId("unsent-cards").locator("li").first()).toBeVisible();
  await shot(page, "F3-16-mobile-not-sent-en");
  await page.goto("/en/whatsapp?tab=overview");
  await shot(page, "F3-17-mobile-overview-en");
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto("/en/whatsapp?tab=reminders");
  await shot(page, "F3-18-tablet-reminders-en", false);
});

test("Urdu, right to left", async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, SUP, "ur");
  await page.goto("/ur/whatsapp");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: "واٹس ایپ ایجنٹ", level: 1 })).toBeVisible();
  await expect(page.getByRole("tab", { name: "جائزہ" })).toHaveAttribute("aria-selected", "true");
  await shot(page, "F3-19-overview-ur");
  await tab(page, "نہ بھیجے گئے");
  await page.getByLabel("تسلیم شدہ بھی دکھائیں").check();
  await expect(page.getByTestId("unsent-table").locator("tbody tr").first()).toBeVisible();
  await shot(page, "F3-20-not-sent-ur");
  await tab(page, "عبارتیں");
  const note = page.locator('[data-wording-key="emergency"]').getByTestId("wording-note");
  await expect(note).toHaveText("حفاظتی عبارت: واٹس ایپ فعال ہونے سے پہلے اس کی منظوری ضروری ہے۔");
  await expect(page.locator("main")).not.toContainText("safety-critical: approve before WhatsApp is enabled");
  await shot(page, "F3-21-wording-ur", false);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/ur/whatsapp?tab=unsent");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
  await shot(page, "F3-22-mobile-not-sent-ur", false);
  expect(problems).toEqual([]);
});
