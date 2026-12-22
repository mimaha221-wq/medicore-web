import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import { REC, SHOTS, signIn, watchConsole } from "./helpers";
import { DEMO_HOSPITAL, audits, sql } from "./db";

// F6 Patients. Searching and opening a record only READ, but the backend writes an
// audit row for each ("patient.search", "patient.view"); these tests count them in the
// local database. The one booking made here is in the disposable sandbox hospital from
// e2e/fixtures/make_doctors.py --sandbox, for a dummy patient.
const J = process.env.E2E_DOCTORS_JSON ? JSON.parse(fs.readFileSync(process.env.E2E_DOCTORS_JSON, "utf8")) : null;
const D_REC = process.env.E2E_DOC_REC_TOKEN ?? "";
const MR = "MR-DEMO-1002";

test.describe.configure({ mode: "serial" });
test.skip(!REC, "E2E_TOKEN needed (see INTEGRATION-TEST-GUIDE.md)");

async function shot(page: Page, name: string, full = true) {
  const vp = page.viewportSize()!;
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  if (full && h > vp.height) await page.setViewportSize({ width: vp.width, height: h });
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/${name}.png` });
  await page.setViewportSize(vp);
}
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
const PATIENT_READ = /\/api\/bff\/patients\/[0-9a-f-]{36}$/;
const APPT_DETAIL = /\/api\/bff\/appointments\/[0-9a-f-]{36}$/;
function track(page: Page) {
  const seen: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/api/bff/")) seen.push(`${r.method()} ${new URL(r.url()).pathname}${new URL(r.url()).search}`); });
  return seen;
}

test("search by MR and by mobile: the list equals the API answer; one audit row per press, none while typing", async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, REC);
  await page.goto("/en/patients");
  const box = page.getByLabel("Mobile number or MR number");
  const s0 = audits(DEMO_HOSPITAL, "patient.search");
  await box.pressSequentially(MR, { delay: 20 });
  await page.waitForTimeout(800);
  expect(audits(DEMO_HOSPITAL, "patient.search")).toBe(s0);
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url().includes("/api/bff/patients?")),
    page.getByRole("button", { name: "Search", exact: true }).click(),
  ]);
  const api = (await res.json()) as { mr_number: string; name_masked: string }[];
  await expect(page.getByText(`${api.length} patient found`)).toBeVisible();
  for (const p of api) await expect(page.getByText(p.name_masked, { exact: true })).toBeVisible();
  expect(audits(DEMO_HOSPITAL, "patient.search")).toBe(s0 + 1);
  await shot(page, "F6-01-patients-search-en");

  await box.fill("03000000101");
  const [res2] = await Promise.all([
    page.waitForResponse((r) => r.url().includes("/api/bff/patients?phone=")),
    page.getByRole("button", { name: "Search", exact: true }).click(),
  ]);
  const api2 = (await res2.json()) as { name_masked: string }[];
  expect(api2.length).toBeGreaterThan(0); // families can share a number, so there may be several
  await expect(page.getByText(api2.length === 1 ? "1 patient found" : `${api2.length} patients found`)).toBeVisible();
  await expect(page.getByRole("button", { name: "Open record" })).toHaveCount(api2.length);
  expect(audits(DEMO_HOSPITAL, "patient.search")).toBe(s0 + 2);
  expect(problems).toEqual([]);
});

test("the record is read only when opened (one patient.view); bookings link to their day, no booking detail reads", async ({ page }) => {
  const problems = watchConsole(page);
  const seen = track(page);
  await signIn(page, REC);
  await page.goto("/en/patients");
  await page.getByLabel("Mobile number or MR number").fill(MR);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const v0 = audits(DEMO_HOSPITAL, "patient.view");
  await expect(page.getByRole("button", { name: "Open record" })).toBeVisible();
  await page.waitForTimeout(1500);
  expect(audits(DEMO_HOSPITAL, "patient.view")).toBe(v0);
  expect(seen.filter((u) => PATIENT_READ.test(u.split(" ")[1]))).toEqual([]);
  await page.getByRole("button", { name: "Open record" }).click();
  const rec = page.getByTestId("patient-record");
  await expect(rec.getByText("Demo Sadia Ali")).toBeVisible();
  await expect(rec.getByText(MR)).toBeVisible();
  expect(audits(DEMO_HOSPITAL, "patient.view")).toBe(v0 + 1);
  const links = page.getByTestId("patient-bookings").getByRole("link", { name: "Open day" });
  await expect(links.first()).toBeVisible();
  expect(await links.first().getAttribute("href")).toMatch(/\/en\/appointments\?date=\d{4}-\d{2}-\d{2}$/);
  await shot(page, "F6-02-patient-record-en", false);
  await page.waitForTimeout(1000);
  expect(seen.filter((u) => APPT_DETAIL.test(u.split(" ")[1].split("?")[0]))).toEqual([]);
  expect(seen.filter((u) => PATIENT_READ.test(u.split(" ")[1]))).toHaveLength(1);
  await page.getByRole("dialog", { name: "Patient record" }).getByRole("button", { name: "Close" }).last().click();
  await expect(rec).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("top-bar search opens Patients with results and removes the text from the address", async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, REC);
  const s0 = audits(DEMO_HOSPITAL, "patient.search");
  await page.locator("#global-search").fill(MR);
  await page.locator("#global-search").press("Enter");
  await expect(page.getByText("1 patient found")).toBeVisible();
  await expect(page).toHaveURL(/\/en\/patients$/);
  expect(audits(DEMO_HOSPITAL, "patient.search")).toBe(s0 + 1);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Find a patient" })).toBeVisible();
  await page.waitForTimeout(800);
  expect(audits(DEMO_HOSPITAL, "patient.search")).toBe(s0 + 1); // a reload never repeats the search
  expect(problems).toEqual([]);
});

test("book for this patient (sandbox hospital, dummy patient)", async ({ page }) => {
  test.skip(!J || !D_REC, "sandbox from make_doctors.py needed");
  const problems = watchConsole(page);
  const before = Number(sql(`select count(*) from appointments where hospital_id='${J.hospital}'`));
  await signIn(page, D_REC);
  await page.goto("/en/patients");
  await page.getByLabel("Mobile number or MR number").fill(J.mr[0]);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("button", { name: "Open record" }).click();
  await expect(page.getByTestId("patient-bookings")).toBeVisible();
  await page.getByRole("button", { name: "Book for this patient" }).click();
  const sheet = page.getByRole("dialog", { name: "New booking" });
  const day = new Date(`${J.booking_day}T00:00:00Z`); day.setUTCDate(day.getUTCDate() + 2);
  await sheet.getByLabel("Department code").fill(J.department_code);
  await sheet.getByLabel("From").fill(day.toISOString().slice(0, 10));
  await sheet.getByRole("button", { name: "Show free slots" }).click();
  await sheet.getByRole("listbox").getByRole("option").first().click();
  await sheet.getByRole("button", { name: "Next" }).click();
  await sheet.getByLabel(/Reason for visit/).fill("follow-up (e2e dummy)");
  await sheet.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByText("Booking confirmed.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Open that day in Appointments" })).toHaveAttribute("href", new RegExp(`date=${day.toISOString().slice(0, 10)}$`));
  expect(Number(sql(`select count(*) from appointments where hospital_id='${J.hospital}'`))).toBe(before + 1);
  await shot(page, "F6-03-patient-booked-sandbox-en");
  expect(problems).toEqual([]);
});

test("Urdu right-to-left and layouts (tablet, mobile)", async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, REC, "ur");
  await page.goto("/ur/patients");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.locator("#patient-q").fill(MR);
  await page.locator("form[role=search] button[type=submit]").last().click();
  await expect(page.getByText(MR)).toBeVisible();
  await noOverflow(page);
  await shot(page, "F6-04-patients-ur");
  await page.getByRole("button", { name: "ریکارڈ کھولیں" }).click();
  await expect(page.getByTestId("patient-record").getByText("Demo Sadia Ali")).toBeVisible();
  await expect(page.getByTestId("patient-bookings").getByRole("link").first()).toBeVisible();
  await shot(page, "F6-05-patient-record-ur", false);
  await page.keyboard.press("Escape");
  for (const [w, h, tag] of [[820, 1180, "tablet"], [390, 844, "mobile"]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/en/patients");
    await page.locator("#patient-q").fill(MR);
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect(page.getByText(MR)).toBeVisible();
    await noOverflow(page);
    await shot(page, `F6-06-patients-${tag}-en`);
  }
  expect(problems).toEqual([]);
});
