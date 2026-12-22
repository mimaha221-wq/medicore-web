import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import { REC, SUP, SHOTS, signIn, watchConsole } from "./helpers";
import { DEMO_HOSPITAL, audits, demoScheduleFingerprint, sql } from "./db";

// F6 Doctors & schedules. Every change runs ONLY in a disposable sandbox hospital
// made by e2e/fixtures/make_doctors.py --sandbox (dummy doctor, dummy patients, two
// dummy bookings). The demo hospital is only read, and a fingerprint proves its
// timetable, leave, closures and clinic sittings are unchanged at the end.
// Cancelling a sitting cannot be undone (no backend route), so it runs only in the sandbox.
const J = process.env.E2E_DOCTORS_JSON ? JSON.parse(fs.readFileSync(process.env.E2E_DOCTORS_JSON, "utf8")) : null;
const D_REC = process.env.E2E_DOC_REC_TOKEN ?? "";
const D_SUP = process.env.E2E_DOC_SUP_TOKEN ?? "";
const D_ADM = process.env.E2E_DOC_ADM_TOKEN ?? "";
const EXPECTED = /status of (403|404)/; // refusals these tests cause on purpose

test.describe.configure({ mode: "serial" });
test.skip(!J || !D_REC || !D_SUP || !D_ADM || !REC || !SUP, "sandbox from make_doctors.py and tokens needed (see INTEGRATION-TEST-GUIDE.md)");

let demoBefore = "";
test.beforeAll(() => { demoBefore = demoScheduleFingerprint(); });
test.afterAll(() => { expect(demoScheduleFingerprint()).toBe(demoBefore); });

async function shot(page: Page, name: string) {
  const vp = page.viewportSize()!;
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  if (h > vp.height) await page.setViewportSize({ width: vp.width, height: h });
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/${name}.png` });
  await page.setViewportSize(vp);
}
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
const H = () => J.hospital as string;
const active = () => Number(sql(`select count(*) from appointments where id in ('${(J.bookings as string[]).join("','")}') and status in ('confirmed','pending_approval')`));
const plus = (d: string, n: number) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

test("receptionist: timetable and leave are read only; no sitting card; no change buttons", async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, D_REC);
  await page.goto(`/en/doctors?doctor=${J.doctor}`);
  await expect(page.getByTestId("schedule-table").locator("tbody tr")).toHaveCount(7);
  await expect(page.getByText("Only an admin can change the timetable.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Add clinic hours|Add leave|Remove/ })).toHaveCount(0);
  await expect(page.getByTestId("sitting-card")).toHaveCount(0);
  await expect(page.getByTestId("doctors-not-available")).toBeVisible();
  await page.getByRole("tab", { name: "Hospital closures" }).click();
  await expect(page.getByText("Supervisors and admins can add or remove closures.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add closure" })).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("doctor picker finds the doctor from bookings and by department code", async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, D_REC);
  await page.goto("/en/doctors");
  const picker = page.getByTestId("doctor-picker");
  await expect(picker.getByLabel("Doctor", { exact: true }).locator("option", { hasText: /Dr\. E2E Sandbox/ })).toHaveCount(1);
  await picker.getByLabel("Find doctors by department code").fill(J.department_code);
  await picker.getByRole("button", { name: "Find" }).click();
  await expect(picker.getByText(`1 doctor found in ${J.department_code}.`)).toBeVisible();
  await picker.getByLabel("Doctor", { exact: true }).selectOption(J.doctor);
  await expect(page).toHaveURL(new RegExp(`doctor=${J.doctor}`));
  await expect(page.getByTestId("schedule-table")).toBeVisible();
  expect(problems).toEqual([]);
});

test("admin adds and removes clinic hours (sandbox); each change is audited", async ({ page }) => {
  const problems = watchConsole(page);
  const [c0, d0] = [audits(H(), "schedule.create"), audits(H(), "schedule.delete")];
  await signIn(page, D_ADM);
  await page.goto(`/en/doctors?doctor=${J.doctor}`);
  const rows = page.getByTestId("schedule-table").locator("tbody tr");
  await expect(rows).toHaveCount(7);
  await page.getByRole("button", { name: "Add clinic hours" }).click();
  const form = page.getByTestId("schedule-form");
  await form.getByLabel("Day").selectOption({ label: "Monday" });
  await form.getByLabel("Booking type").selectOption({ label: "Token OPD" });
  await form.getByLabel("Start").fill("14:00");
  await form.getByLabel("End").fill("16:00");
  await form.getByRole("button", { name: "Add to timetable" }).click();
  await expect(form.getByText("Enter a whole number from 1 to 500.")).toBeVisible(); // token OPD needs patients per sitting
  await form.getByLabel("Patients per sitting").fill("20");
  await form.getByLabel("Location (optional)").fill("E2E room 2");
  await shot(page, "F6-08-timetable-add-admin-en");
  await form.getByRole("button", { name: "Add to timetable" }).click();
  await expect(page.getByText("Clinic hours added.")).toBeVisible();
  await expect(rows).toHaveCount(8);
  const row = rows.filter({ hasText: "Tokens, 20 per sitting" });
  await expect(row).toContainText("14:00–16:00");
  expect(audits(H(), "schedule.create")).toBe(c0 + 1);
  await row.getByRole("button", { name: /Remove clinic hours/ }).click();
  const dlg = page.getByRole("alertdialog");
  await expect(dlg).toContainText("Existing bookings are kept");
  await dlg.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("Clinic hours removed. Existing bookings are kept.")).toBeVisible();
  await expect(rows).toHaveCount(7);
  expect(audits(H(), "schedule.delete")).toBe(d0 + 1);
  expect(active()).toBe(2);
  expect(problems).toEqual([]);
});

test("supervisor adds leave over the dummy bookings WITHOUT cancelling them, then removes it", async ({ page }) => {
  const problems = watchConsole(page);
  const [c0, d0] = [audits(H(), "leave.create"), audits(H(), "leave.delete")];
  await signIn(page, D_SUP);
  await page.goto(`/en/doctors?doctor=${J.doctor}`);
  await expect(page.getByRole("button", { name: "Add clinic hours" })).toHaveCount(0); // timetable = admin only
  await page.getByRole("button", { name: "Add leave" }).click();
  const form = page.getByTestId("leave-form");
  await form.getByLabel("From date").fill(J.booking_day);
  await form.getByLabel("From time").fill("08:30");
  await form.getByLabel("To date").fill(J.booking_day);
  await form.getByLabel("To time").fill("10:00");
  await form.getByLabel(/Reason/).fill("E2E dummy leave");
  await form.getByRole("button", { name: "Add leave" }).click();
  await expect(page.getByTestId("leave-result")).toHaveText("Leave added. 2 active bookings fall in it");
  await expect(page.getByTestId("leave-list").locator("li")).toHaveCount(1);
  expect(audits(H(), "leave.create")).toBe(c0 + 1);
  expect(active()).toBe(2); // not cancelled
  await shot(page, "F6-09-leave-added-supervisor-en");
  await page.getByTestId("leave-list").getByRole("button", { name: /Remove leave/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("Leave removed.")).toBeVisible();
  await expect(page.getByTestId("leave-list")).toHaveCount(0);
  expect(audits(H(), "leave.delete")).toBe(d0 + 1);
  expect(problems).toEqual([]);
});

test("supervisor adds and removes a closure; an unknown department code saves nothing", async ({ page }) => {
  const problems = watchConsole(page);
  const c0 = audits(H(), "closure.create");
  const rows0 = Number(sql(`select count(*) from hospital_closures where hospital_id='${H()}'`));
  await signIn(page, D_SUP);
  await page.goto("/en/doctors?tab=closures");
  await page.getByRole("button", { name: "Add closure" }).click();
  const form = page.getByTestId("closure-form");
  const day = plus(J.booking_day, 5);
  await form.getByLabel("From").fill(day);
  await form.getByLabel("To (inclusive)").fill(day);
  await form.getByLabel("Name in English").fill("E2E dummy closure");
  await form.getByLabel("Name in Urdu").fill("ٹیسٹ چھٹی");
  await form.getByLabel(/Department codes/).fill("NOPE");
  await form.getByRole("button", { name: "Add closure" }).click();
  await expect(page.getByText("One of the department codes was not found. Nothing was saved.")).toBeVisible();
  expect(Number(sql(`select count(*) from hospital_closures where hospital_id='${H()}'`))).toBe(rows0);
  await form.getByLabel(/Department codes/).fill(J.department_code);
  await form.getByRole("button", { name: "Add closure" }).click();
  await expect(page.getByTestId("closure-result")).toHaveText("Closure added. No active booking falls in it.");
  const list = page.getByTestId("closure-list");
  await expect(list).toContainText("E2E dummy closure");
  await expect(list).toContainText("1 department");
  expect(audits(H(), "closure.create")).toBe(c0 + 1);
  await shot(page, "F6-10-closures-supervisor-en");
  await list.getByRole("button", { name: /Remove closure/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("Closure removed.")).toBeVisible();
  expect(Number(sql(`select count(*) from hospital_closures where hospital_id='${H()}'`))).toBe(rows0);
  expect(problems.filter((p) => !EXPECTED.test(p) && !/^404 \/api\/bff\/closures$/.test(p))).toEqual([]);
});

test("IRREVERSIBLE, sandbox only: cancel a clinic sitting and its bookings after typing the date", async ({ page }) => {
  const problems = watchConsole(page);
  const s0 = audits(H(), "sitting.cancel");
  const sentBefore = Number(sql("select count(*) from outbound_messages where status='sent'"));
  expect(active()).toBe(2);
  await signIn(page, D_SUP);
  await page.goto(`/en/doctors?doctor=${J.doctor}`);
  await expect(page.getByTestId("schedule-table")).toBeVisible(); // page is live and the timetable loaded
  const card = page.getByTestId("sitting-card");
  await card.getByLabel("Date").fill(J.booking_day);
  await expect(card.getByLabel("Clinic start")).toHaveValue(J.sitting_start);
  await card.getByTestId("sitting-cancel-bookings").check();
  await card.getByRole("button", { name: "Cancel this sitting" }).click();
  const dlg = page.getByRole("alertdialog");
  await expect(dlg).toContainText("This cannot be undone.");
  await dlg.getByTestId("danger-typed").fill("not the date");
  await dlg.getByRole("button", { name: "Cancel this sitting" }).click();
  await expect(dlg.getByText("The text does not match. Nothing was sent.")).toBeVisible();
  expect(audits(H(), "sitting.cancel")).toBe(s0);
  await shot(page, "F6-11-sitting-cancel-confirm-en");
  await dlg.getByTestId("danger-typed").fill(J.booking_day);
  await dlg.getByRole("button", { name: "Cancel this sitting" }).click();
  await expect(card.getByTestId("sitting-result")).toContainText("2 active bookings were in it; 2 were cancelled.");
  expect(audits(H(), "sitting.cancel")).toBe(s0 + 1);
  expect(active()).toBe(0);
  expect(sql(`select string_agg(distinct status, ',') from appointments where id in ('${(J.bookings as string[]).join("','")}')`)).toBe("cancelled_by_hospital");
  expect(sql(`select status from clinic_sessions where hospital_id='${H()}' and session_date='${J.booking_day}'`)).toBe("cancelled");
  expect(Number(sql("select count(*) from outbound_messages where status='sent'"))).toBe(sentBefore); // nothing sent: switches off
  await shot(page, "F6-12-sitting-cancelled-en");
  expect(problems).toEqual([]);
});

test("the backend refuses what the screen hides: supervisor timetable change = 403; another hospital's doctor = no rows", async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, D_SUP);
  const out = await page.evaluate(async ([doc, other]) => {
    const h = { "x-medicore-csrf": "1", "content-type": "application/json" };
    const a = await fetch(`/api/bff/doctors/${doc}/schedules`, { method: "POST", headers: h, body: JSON.stringify({ weekday: 0, start_time: "18:00:00", end_time: "19:00:00", slot_minutes: 15, booking_mode: "timed" }) });
    const b = await fetch(`/api/bff/doctors/${other}/schedules`);
    return { post: a.status, other: b.status, rows: b.ok ? (await b.json()).length : -1 };
  }, [J.doctor, sql(`select id from doctors where hospital_id='${DEMO_HOSPITAL}' order by id limit 1`)]);
  expect(out.post).toBe(403);
  expect(out.other === 404 || out.rows === 0).toBe(true);
  expect(problems.filter((p) => !EXPECTED.test(p) && !/^40[34] /.test(p))).toEqual([]);
});

test("demo hospital: read-only views and layouts (desktop, tablet, mobile; English and Urdu)", async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, SUP);
  await page.goto("/en/doctors");
  const opt = page.getByTestId("doctor-picker").getByLabel("Doctor", { exact: true }).locator("option[value]:not([value=''])").first();
  await expect(opt).toBeAttached();
  const doc = await opt.getAttribute("value");
  await page.goto(`/en/doctors?doctor=${doc}`);
  await expect(page.getByTestId("schedule-table")).toBeVisible();
  await shot(page, "F6-07-doctors-supervisor-en");
  for (const [w, h, tag] of [[820, 1180, "tablet"], [390, 844, "mobile"]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.reload();
    await expect(page.getByTestId("schedule-table")).toBeVisible();
    await noOverflow(page);
    await shot(page, `F6-13-doctors-${tag}-en`);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("link", { name: "اردو" }).click();
  await expect(page).toHaveURL(/\/ur\/doctors/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: "ڈاکٹر اور شیڈول" })).toBeVisible();
  await noOverflow(page);
  await shot(page, "F6-14-doctors-supervisor-ur");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/ur/doctors?tab=closures");
  await expect(page.getByTestId("closures-card")).toBeVisible();
  await noOverflow(page);
  await shot(page, "F6-15-closures-mobile-ur");
  expect(problems).toEqual([]);
});
