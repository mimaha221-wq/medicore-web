import { test, expect, type Page } from "@playwright/test";
import { ADM, REC, SUP, SHOTS, signIn, watchConsole } from "./helpers";

// F4 Settings, against the local development backend. Dummy data only.
// Booking-rule changes run ONLY in a disposable synthetic hospital made by
//   python e2e/fixtures/make_settings.py --sandbox      (hospital + dummy department E2EDEPT)
// with an admin token for it (E2E_SETTINGS_ADMIN_TOKEN). The demo hospital's rules are only read.
const SET_ADM = process.env.E2E_SETTINGS_ADMIN_TOKEN ?? "";
const SET_HOSPITAL = process.env.E2E_SETTINGS_HOSPITAL ?? "";
const DEMO = process.env.E2E_DEMO_HOSPITAL ?? "992f9886-5688-4e51-888d-2fb2ac56922f";
const OTHER_HOSPITAL = process.env.E2E_OTHER_HOSPITAL ?? "0cca0088-011a-41f7-908e-199979912798";
const BACKEND = process.env.E2E_BACKEND_URL ?? "http://127.0.0.1:8000";
const EXPECTED = /status of (403|404|422)/; // refusals these tests cause on purpose
const FIVE = ["MEDICORE_WHATSAPP_ENABLED", "MEDICORE_REMINDERS_ENABLED", "MEDICORE_ENGLISH_TEMPLATE_FALLBACK_ALLOWED",
  "MEDICORE_BOOKING_AGENT_ENABLED", "MEDICORE_WHATSAPP_ALLOW_REAL_META"];

test.describe.configure({ mode: "serial" });
test.skip(!REC || !SUP || !ADM || !SET_ADM || !SET_HOSPITAL, "demo tokens and the settings sandbox token are needed (see README)");

type Json = Record<string, unknown>;
async function bff(page: Page, method: string, path: string, body?: unknown): Promise<{ status: number; body: Json & Json[] }> {
  return page.evaluate(async ([m, p, b]) => {
    const r = await fetch(`/api/bff${p}`, { method: m as string, headers: { "x-medicore-csrf": "1", "content-type": "application/json" }, body: b === undefined ? undefined : JSON.stringify(b) });
    let j: unknown = null; try { j = await r.json(); } catch { /* empty */ }
    return { status: r.status, body: j as never };
  }, [method, path, body] as const);
}
async function shot(page: Page, name: string, full = true) {
  if (full) {
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    const vp = page.viewportSize()!;
    if (h > vp.height) await page.setViewportSize({ width: vp.width, height: h });
    await page.screenshot({ animations: "disabled", path: `${SHOTS}/${name}.png` });
    await page.setViewportSize(vp);
  } else {
    await page.screenshot({ animations: "disabled", path: `${SHOTS}/${name}.png` });
  }
}
const writes = (page: Page) => {
  const out: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/api/bff/") && r.method() !== "GET") out.push(`${r.method()} ${new URL(r.url()).pathname}`); });
  return out;
};

test("receptionist: booking rules read only, supervisor sections hidden, the backend refuses changes", async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, REC);
  await page.goto("/en/settings");
  await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Settings" }).first()).toHaveAttribute("aria-current", "page");
  const api = (await bff(page, "GET", "/booking-policies")).body as Json[];
  const hospital = api.find((p) => !p.department_code)!;
  const card = page.locator('[data-policy="hospital"]');
  await expect(card.locator('[data-field="hold_minutes"]')).toHaveText(`${hospital.hold_minutes} min`);
  await expect(card.locator('[data-field="horizon_days"]')).toHaveText(`${hospital.horizon_days} days`);
  await expect(page.getByRole("button", { name: /^Edit/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add department rules" })).toHaveCount(0);
  await expect(page.locator("#handovers")).toHaveCount(0);
  await expect(page.locator("#whatsapp")).toHaveCount(0);
  await expect(page.getByTestId("settings-nav").getByRole("link")).toHaveText(["Booking rules", "Your access and roles", "Language and region", "Security and system", "Not available yet"]);
  await expect(page.getByTestId("access-role")).toContainText("Receptionist");
  await expect(page.getByText("Supervisors and admins can see the server switches.")).toBeVisible();
  await expect(page.getByTestId("system-lock")).toContainText("On: switching on is refused");
  expect((await bff(page, "PUT", "/booking-policies", { ...hospital, department_code: null })).status).toBe(403);
  expect((await bff(page, "PUT", "/whatsapp/handoff-settings", { timeout_minutes: 15, desk_hours: null })).status).toBe(403);
  await shot(page, "F4-05-receptionist-en");
  expect(problems.filter((p) => !EXPECTED.test(p))).toEqual([]);
});

test("supervisor: switch states from the backend, five switches, enable lock, everything read only", async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, SUP);
  await page.goto("/en/settings");
  const sending = (await bff(page, "GET", "/whatsapp/sending")).body;
  const reminders = (await bff(page, "GET", "/whatsapp/reminders")).body;
  expect([sending.enabled, sending.global_enabled, reminders.enabled, reminders.global_enabled, reminders.english_template_fallback, reminders.fallback_allowed])
    .toEqual([false, false, false, false, false, false]);
  const sw = page.getByTestId("wa-switches");
  for (const name of ["WhatsApp sending", "Appointment reminders", "English template fallback"]) {
    await expect(sw.getByRole("switch", { name })).toHaveAttribute("aria-checked", "false");
    await expect(sw.getByRole("switch", { name })).toHaveAttribute("aria-disabled", "true");
  }
  await expect(page.getByTestId("wa-evening")).toContainText(String(reminders.evening_time));
  await expect(page.getByTestId("wa-quiet")).toContainText(`${reminders.quiet_start} – ${reminders.quiet_end}`);
  const locked = page.locator("#whatsapp").locator('[data-locked="true"]');
  await expect(locked).toBeDisabled();
  const rows = page.getByTestId("system-switches").locator("li");
  await expect(rows).toHaveCount(5);
  for (const n of FIVE.slice(0, 3)) await expect(page.locator(`[data-switch="${n}"]`)).toContainText("Off");
  for (const n of FIVE.slice(3)) await expect(page.locator(`[data-switch="${n}"]`)).toContainText("Not reported by the backend");
  await expect(page.getByTestId("system-lock")).toContainText("On: switching on is refused");
  await expect(page.getByTestId("system-backend")).toContainText("Connected");
  // handover settings are read only for supervisors; booking rules too
  await expect(page.locator("#handovers").getByRole("button", { name: "Edit" })).toHaveCount(0);
  await expect(page.locator("#booking").getByRole("button", { name: /^Edit/ })).toHaveCount(0);
  for (const p of ["/whatsapp/sending/enable", "/whatsapp/reminders/enable", "/whatsapp/reminders/english-fallback"]) {
    const r = await bff(page, "POST", p, p.endsWith("fallback") ? { enabled: true } : {});
    expect(r.status, p).toBe(403);
    expect(JSON.stringify(r.body)).toContain("switch_locked_by_frontend");
  }
  expect((await bff(page, "PUT", "/booking-policies", { department_code: null, approval_required: true, auto_confirm_enabled: false,
    hold_minutes: 10, min_notice_minutes: 120, horizon_days: 30, max_active_per_phone_per_day: 3, offer_count: 3 })).status).toBe(403);
  await shot(page, "F4-06-supervisor-en");
  expect(problems.filter((p) => !EXPECTED.test(p))).toEqual([]);
});

test("admin (demo hospital): validation and Cancel send nothing; the pilot switches cannot be changed", async ({ page }) => {
  const problems = watchConsole(page);
  const w = writes(page);
  await signIn(page, ADM);
  await page.goto("/en/settings");
  const before = (await bff(page, "GET", "/booking-policies")).body;
  await shot(page, "F4-01-settings-admin-en");
  await page.getByRole("button", { name: "Edit booking rules: Hospital-wide rules" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("switch", { name: "Staff approve every AI booking" })).toHaveAttribute("aria-disabled", "true");
  await expect(sheet.getByRole("switch", { name: "Auto-confirm returning patients" })).toHaveAttribute("aria-disabled", "true");
  await expect(sheet.getByRole("button", { name: "Review changes" })).toBeDisabled();
  await sheet.getByLabel("Slot hold time").fill("61");
  await expect(sheet.getByText("Enter a whole number from 2 to 60.")).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Review changes" })).toBeDisabled();
  await sheet.getByLabel("Slot hold time").fill("11");
  await sheet.getByRole("button", { name: "Review changes" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm.getByTestId("policy-changes")).toContainText("→ 11 min");
  await shot(page, "F4-02-edit-confirm-en", false);
  await confirm.getByRole("button", { name: "Cancel" }).click();
  await sheet.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(w).toEqual([]);
  expect((await bff(page, "GET", "/booking-policies")).body).toEqual(before);
  expect(problems).toEqual([]);
});

test("admin (disposable settings hospital): save a rule change, unknown department refused, add department rules with a warning", async ({ page }) => {
  const problems = watchConsole(page);
  const w = writes(page);
  await signIn(page, SET_ADM);
  await page.goto("/en/settings");
  const start = (await bff(page, "GET", "/booking-policies")).body as Json[];
  expect(start).toHaveLength(1);
  // 1) change the hospital-wide hold time, confirm, check the backend, put it back
  for (const [from, to] of [[10, 12], [12, 10]]) {
    await page.getByRole("button", { name: "Edit booking rules: Hospital-wide rules" }).click();
    await page.getByRole("dialog").getByLabel("Slot hold time").fill(String(to));
    await page.getByRole("dialog").getByRole("button", { name: "Review changes" }).click();
    const d = page.getByRole("alertdialog", { name: "Save booking rules: Hospital-wide rules?" });
    await expect(d.getByTestId("policy-changes")).toHaveText(`Slot hold time${from} min → ${to} min`);
    await d.getByRole("button", { name: "Save rules" }).click();
    await expect(page.getByText("Booking rules saved: Hospital-wide rules.")).toBeVisible();
    await expect(page.locator('[data-policy="hospital"] [data-field="hold_minutes"]')).toHaveText(`${to} min`);
    const now = ((await bff(page, "GET", "/booking-policies")).body as Json[]).find((p) => !p.department_code)!;
    expect([now.hold_minutes, now.approval_required, now.auto_confirm_enabled]).toEqual([to, true, false]);
  }
  // 2) a department code the backend does not know: refused, nothing saved
  await page.getByRole("button", { name: "Add department rules" }).click();
  await page.getByRole("dialog").getByLabel("Department code").fill("NOPE");
  await expect(page.getByRole("dialog").getByText(/This cannot be undone/)).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Review changes" }).click();
  let c = page.getByRole("alertdialog", { name: "Add booking rules for NOPE?" });
  await c.getByRole("button", { name: "Save rules" }).click();
  await expect(c.getByRole("alert")).toHaveText("Tick the box first.");
  await c.getByRole("checkbox").check();
  await c.getByRole("button", { name: "Save rules" }).click();
  await expect(page.getByText("The backend has no department with the code NOPE. Nothing was saved.")).toBeVisible();
  expect((await bff(page, "GET", "/booking-policies")).body).toHaveLength(1);
  // 3) the dummy department: warning + required box, then saved
  await page.getByRole("button", { name: "Add department rules" }).click();
  await page.getByRole("dialog").getByLabel("Department code").fill("e2edept");
  await page.getByRole("dialog").getByLabel("Booking horizon").fill("7");
  await page.getByRole("dialog").getByRole("button", { name: "Review changes" }).click();
  c = page.getByRole("alertdialog", { name: "Add booking rules for E2EDEPT?" });
  await expect(c.getByText("This cannot be undone: the backend has no route to remove department rules. They can only be changed later.")).toBeVisible();
  await c.getByRole("checkbox").check();
  await shot(page, "F4-03-add-department-confirm-en", false);
  await c.getByRole("button", { name: "Save rules" }).click();
  await expect(page.getByText("Booking rules saved: E2EDEPT.")).toBeVisible();
  const dept = ((await bff(page, "GET", "/booking-policies")).body as Json[]).find((p) => p.department_code === "E2EDEPT")!;
  expect([dept.horizon_days, dept.approval_required, dept.auto_confirm_enabled]).toEqual([7, true, false]);
  await expect(page.locator('[data-policy="E2EDEPT"] [data-field="horizon_days"]')).toHaveText("7 days");
  // 4) the same department again is caught before anything is sent
  await page.getByRole("button", { name: "Add department rules" }).click();
  await page.getByRole("dialog").getByLabel("Department code").fill("E2EDEPT");
  await expect(page.getByRole("dialog").getByText("This department already has its own rules. Edit them instead.")).toBeVisible();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Review changes" })).toBeDisabled();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await shot(page, "F4-04-booking-rules-saved-en");
  expect(w.filter((x) => x === "PUT /api/bff/booking-policies")).toHaveLength(4);
  expect(w.every((x) => x === "PUT /api/bff/booking-policies")).toBe(true);
  // the only refusal is the unknown department code (404 from the backend)
  expect(problems.filter((p) => !EXPECTED.test(p) && p !== "404 /api/bff/booking-policies")).toEqual([]);
});

test("tenant isolation: rules come from the session's hospital only", async ({ page, request }) => {
  await signIn(page, ADM);
  await page.goto("/en/settings");
  const viaApp = (await bff(page, "GET", "/booking-policies")).body;
  const direct = await request.get(`${BACKEND}/api/v1/hospitals/${DEMO}/booking-policies`, { headers: { authorization: `Bearer ${ADM}` } });
  expect(await direct.json()).toEqual(viaApp);
  for (const h of [OTHER_HOSPITAL, SET_HOSPITAL]) {
    const r = await request.get(`${BACKEND}/api/v1/hospitals/${h}/booking-policies`, { headers: { authorization: `Bearer ${ADM}` } });
    expect(r.status(), h).toBe(403);
  }
  // the disposable hospital's department rules never show up for the demo hospital
  expect((viaApp as Json[]).some((p) => p.department_code === "E2EDEPT")).toBe(false);
  await expect(page.locator('[data-policy="E2EDEPT"]')).toHaveCount(0);
});

test("dashboard (F0) still reads the same rules", async ({ page }) => {
  await signIn(page, REC);
  await expect(page.getByText("Connected to the MediCore backend")).toBeVisible();
});

test("phone, tablet and desktop layouts", async ({ page }) => {
  await signIn(page, ADM);
  for (const [w, h] of [[390, 844], [820, 1180], [1440, 1000]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/en/settings");
    await expect(page.locator('[data-policy="hospital"]')).toBeVisible();
    await page.waitForLoadState("networkidle");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow, `${w}px: no sideways scrolling`).toBe(false);
  }
  await page.setViewportSize({ width: 820, height: 1180 });
  await shot(page, "F4-07-tablet-en", false);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/settings");
  await expect(page.locator('[data-policy="hospital"]')).toBeVisible();
  await page.waitForLoadState("networkidle");
  await shot(page, "F4-08-mobile-en");
});

test("Urdu, right to left, and the language switch", async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, ADM);
  await page.goto("/en/settings");
  await page.getByTestId("language-options").getByRole("link", { name: "اردو" }).click();
  await expect(page).toHaveURL(/\/ur\/settings/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: "ترتیبات", level: 1 })).toBeVisible();
  await expect(page.getByText("پورے ہسپتال کے اصول")).toBeVisible();
  await expect(page.getByTestId("language-options").getByRole("link", { name: "اردو" })).toHaveAttribute("aria-current", "true");
  await page.waitForLoadState("networkidle");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
  await shot(page, "F4-09-settings-ur");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/ur/settings");
  await expect(page.getByText("پورے ہسپتال کے اصول")).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  await shot(page, "F4-10-mobile-ur", false);
  expect(problems).toEqual([]);
});
