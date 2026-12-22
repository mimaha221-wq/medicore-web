import { test, expect, type Page } from "@playwright/test";
import { REC, SUP, SHOTS, signIn, watchConsole } from "./helpers";

// Runs against the local development backend with its synthetic demo data
// (hospital "MediCore Demo Hospital", patients MR-DEMO-10xx, department GEN).
// It creates and cancels dummy bookings in that local database only.
const DEMO_MR = process.env.E2E_DEMO_MR ?? "MR-DEMO-1002";
const DEMO_DEPT = process.env.E2E_DEMO_DEPT ?? "GEN";
const UUID_PATH = /\/api\/bff\/appointments\/[0-9a-f-]{36}$/;

function pktPlus(days: number) {
  const d = new Date(Date.now() + days * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(d);
}

function countDetailReads(page: Page) {
  const seen = { n: 0 };
  page.on("request", (r) => { if (r.method() === "GET" && UUID_PATH.test(new URL(r.url()).pathname)) seen.n++; });
  return seen;
}

test.skip(!REC, "E2E_TOKEN not set");

test("day, week and queue views load from the backend; no detail is read until a click", async ({ page }) => {
  const problems = watchConsole(page);
  const reads = countDetailReads(page);
  await signIn(page, REC);
  await page.goto(`/en/appointments`);
  await expect(page.getByRole("heading", { name: "Appointments", level: 1 })).toBeVisible();
  // find a day with bookings in the next 10 days
  let found = "";
  for (let i = 0; i <= 10 && !found; i++) {
    const d = pktPlus(i);
    await page.goto(`/en/appointments?date=${d}`);
    await page.waitForLoadState("networkidle");
    if (await page.locator("table tbody tr").count() > 0) found = d;
  }
  expect(found, "a demo day with bookings").not.toBe("");
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/F1-01-day-en.png`, fullPage: true });

  await page.getByRole("tab", { name: /Week/ }).click();
  await expect(page).toHaveURL(/view=week/);
  await page.waitForLoadState("networkidle");
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/F1-02-week-en.png`, fullPage: true });

  await page.getByRole("tab", { name: /Approval queue/ }).click();
  await page.waitForLoadState("networkidle");
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/F1-03-queue-en.png`, fullPage: true });

  expect(reads.n).toBe(0); // lists never open (audit) a booking by themselves
  await page.getByRole("tab", { name: /Day/ }).click();
  await page.goto(`/en/appointments?date=${found}`);
  // the panel must show the same booking as the clicked row (same doctor and time)
  const first = page.locator("table tbody tr").first();
  const rowDoctor = (await first.locator("td").nth(2).locator("span span").first().innerText()).trim();
  const rowTime = (await first.locator("td").nth(0).locator("span.ltr-text").first().innerText()).trim();
  await first.click();
  const dialog = page.getByRole("dialog", { name: "Booking details" });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("dd", { hasText: rowDoctor })).toBeVisible();
  await expect(dialog.getByText(new RegExp(rowTime.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))).toBeVisible();
  await expect(dialog.getByText("Opening a booking is recorded in the audit log.")).toBeVisible();
  await expect(dialog.getByText("Department name not available yet")).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/F1-04-detail-en.png` });
  expect(reads.n).toBe(1);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("filters: status and quick filter narrow the list", async ({ page }) => {
  await signIn(page, REC);
  await page.goto(`/en/appointments?status=rejected&date=${pktPlus(1)}`);
  await expect(page.getByLabel("Status")).toHaveValue("rejected");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).not.toHaveURL(/status=/);
  await page.getByLabel("Filter this list").fill("zzzz-no-match");
  await expect(page.getByText("No bookings on this day")).toBeVisible();
});

test("receptionist books a dummy patient, sees it confirmed, cannot cancel for the hospital, cancels for the patient", async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, REC);
  await page.goto(`/en/appointments`);
  await page.getByRole("button", { name: "New booking" }).click();
  const sheet = page.getByRole("dialog", { name: "New booking" });
  await sheet.getByLabel("Mobile number or MR number").fill(DEMO_MR);
  await sheet.getByRole("button", { name: "Search" }).click();
  await expect(sheet.getByText("1 patient found")).toBeVisible();
  await sheet.getByRole("button", { name: "Choose" }).click();
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/F1-05-book-patient-en.png` });
  await sheet.getByRole("button", { name: "Next" }).click();
  await sheet.getByLabel("Department code").fill(DEMO_DEPT);
  await sheet.getByLabel("From").fill(pktPlus(8));
  await sheet.getByRole("button", { name: "Show free slots" }).click();
  const slot = sheet.getByRole("listbox").getByRole("option").first();
  await expect(slot).toBeVisible();
  await slot.click();
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/F1-06-book-slot-en.png` });
  await sheet.getByRole("button", { name: "Next" }).click();
  await sheet.getByLabel(/Reason for visit/).fill("follow-up (e2e dummy)");
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/F1-07-book-confirm-en.png` });
  await sheet.getByRole("button", { name: "Confirm booking" }).click();

  const detail = page.getByRole("dialog", { name: "Booking details" });
  await expect(detail).toBeVisible();
  await expect(detail.getByText("Confirmed", { exact: true })).toBeVisible();
  await expect(detail.getByText("Attendance can be marked once the appointment time has started.")).toBeVisible();
  await expect(detail.getByRole("button", { name: "Seen" })).toBeDisabled();

  await detail.getByRole("button", { name: "Cancel booking" }).click();
  await expect(detail.getByRole("radio", { name: "Hospital" })).toBeDisabled();
  await expect(detail.getByText("Hospital cancellations need a supervisor.")).toBeVisible();
  await detail.getByRole("button", { name: "Cancel booking" }).click();
  await expect(detail.getByText("Booking cancelled.")).toBeVisible();
  await expect(detail.getByText("Cancelled by patient", { exact: true })).toBeVisible();
  expect(problems).toEqual([]);
});

test("reschedule moves a dummy booking to another slot", async ({ page }) => {
  await signIn(page, REC);
  await page.goto(`/en/appointments`);
  await page.getByRole("button", { name: "New booking" }).click();
  const sheet = page.getByRole("dialog", { name: "New booking" });
  await sheet.getByLabel("Mobile number or MR number").fill(DEMO_MR);
  await sheet.getByRole("button", { name: "Search" }).click();
  await sheet.getByRole("button", { name: "Choose" }).click();
  await sheet.getByRole("button", { name: "Next" }).click();
  await sheet.getByLabel("Department code").fill(DEMO_DEPT);
  await sheet.getByLabel("From").fill(pktPlus(9));
  await sheet.getByRole("button", { name: "Show free slots" }).click();
  await sheet.getByRole("listbox").getByRole("option").first().click();
  await sheet.getByRole("button", { name: "Next" }).click();
  await sheet.getByRole("button", { name: "Confirm booking" }).click();
  const detail = page.getByRole("dialog", { name: "Booking details" });
  await expect(detail.getByText("Confirmed", { exact: true })).toBeVisible();
  await detail.getByRole("button", { name: "Reschedule" }).click();
  await detail.getByLabel("Department code").fill(DEMO_DEPT);
  await detail.getByLabel("From").fill(pktPlus(10));
  await detail.getByRole("button", { name: "Show free slots" }).click();
  await detail.getByRole("listbox").getByRole("option").nth(1).click();
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/F1-08-reschedule-en.png` });
  await detail.getByRole("button", { name: "Move to this slot" }).click();
  await expect(detail.getByText(/Booking moved/)).toBeVisible();
  // tidy up: cancel the new booking
  await detail.getByRole("button", { name: "Cancel booking" }).click();
  await detail.getByRole("button", { name: "Cancel booking" }).click();
  await expect(detail.getByText("Booking cancelled.")).toBeVisible();
});

test("supervisor may cancel for the hospital", async ({ page }) => {
  test.skip(!SUP, "E2E_SUPERVISOR_TOKEN not set");
  await signIn(page, SUP);
  await page.goto(`/en/appointments`);
  await page.getByRole("button", { name: "New booking" }).click();
  const sheet = page.getByRole("dialog", { name: "New booking" });
  await sheet.getByLabel("Mobile number or MR number").fill(DEMO_MR);
  await sheet.getByRole("button", { name: "Search" }).click();
  await sheet.getByRole("button", { name: "Choose" }).click();
  await sheet.getByRole("button", { name: "Next" }).click();
  await sheet.getByLabel("Department code").fill(DEMO_DEPT);
  await sheet.getByLabel("From").fill(pktPlus(11));
  await sheet.getByRole("button", { name: "Show free slots" }).click();
  await sheet.getByRole("listbox").getByRole("option").first().click();
  await sheet.getByRole("button", { name: "Next" }).click();
  await sheet.getByRole("button", { name: "Confirm booking" }).click();
  const detail = page.getByRole("dialog", { name: "Booking details" });
  await detail.getByRole("button", { name: "Cancel booking" }).click();
  await detail.getByRole("radio", { name: "Hospital" }).check();
  await detail.getByLabel("Reason").selectOption("doctor_unavailable");
  await detail.getByRole("button", { name: "Cancel booking" }).click();
  await expect(detail.getByText("Cancelled by hospital", { exact: true })).toBeVisible();
});

test("approval queue badge, queue rows and the pending list agree", async ({ page }) => {
  await signIn(page, REC);
  const queue = await (await page.request.get("/api/bff/appointments/queue")).json();
  const pending = await (await page.request.get("/api/bff/appointments?status=pending_approval&limit=500")).json();
  expect(queue.length).toBe(pending.length);
  await page.goto(`/en/appointments?view=queue`);
  await page.waitForLoadState("networkidle");
  await expect(page.locator("table tbody tr")).toHaveCount(queue.length);
  const tab = page.getByRole("tab", { name: /Approval queue/ });
  if (queue.length > 0) await expect(tab).toContainText(String(queue.length));
});

test("approval queue: approve the first waiting booking (skipped when the queue is empty)", async ({ page }) => {
  await signIn(page, REC);
  await page.goto(`/en/appointments?view=queue`);
  await page.waitForLoadState("networkidle");
  const rows = page.locator("table tbody tr");
  test.skip(await rows.count() === 0, "no pending bookings in the demo data");
  await rows.first().click();
  const detail = page.getByRole("dialog", { name: "Booking details" });
  await detail.getByRole("button", { name: "Approve" }).click();
  await detail.getByLabel("Note (optional)").fill("e2e approve");
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/F1-09-approve-en.png` });
  await detail.getByRole("button", { name: "Approve booking" }).click();
  await expect(detail.getByText("Booking approved.")).toBeVisible();
  await expect(detail.getByText("Confirmed", { exact: true })).toBeVisible();
  await expect(detail.getByText("Why it waits for approval")).toHaveCount(0);
});

test("approval queue: reject a waiting booking with a reason (skipped when the queue is empty)", async ({ page }) => {
  await signIn(page, REC);
  await page.goto(`/en/appointments?view=queue`);
  await page.waitForLoadState("networkidle");
  const rows = page.locator("table tbody tr");
  test.skip(await rows.count() === 0, "no pending bookings in the demo data");
  await rows.first().click();
  const detail = page.getByRole("dialog", { name: "Booking details" });
  await detail.getByRole("button", { name: "Reject" }).click();
  await detail.getByLabel("Reason").selectOption("doctor_full");
  await detail.getByRole("button", { name: "Reject booking" }).click();
  await expect(detail.getByText("Booking rejected.")).toBeVisible();
  await expect(detail.getByText("Rejected", { exact: true })).toBeVisible();
  await expect(detail.getByText("This booking is closed. No more changes are possible.")).toBeVisible();
});

test("Urdu right-to-left and mobile layouts", async ({ page, browser }) => {
  const problems = watchConsole(page);
  await signIn(page, REC);
  await page.goto(`/ur/appointments?date=${pktPlus(5)}`);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: "اپوائنٹمنٹس", level: 1 })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/F1-10-day-ur.png`, fullPage: true });
  await page.goto(`/ur/appointments?date=${pktPlus(5)}&view=week`);
  await page.waitForLoadState("networkidle");
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/F1-11-week-ur.png` });
  expect(problems).toEqual([]);

  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const m = await ctx.newPage();
  await signIn(m, REC);
  await m.goto(`/en/appointments?date=${pktPlus(5)}`);
  await m.waitForLoadState("networkidle");
  await m.screenshot({ animations: "disabled", path: `${SHOTS}/F1-12-mobile-day.png`, fullPage: true });
  const card = m.locator("ul.md\\:hidden button").first();
  if (await card.count()) {
    await card.click();
    await expect(m.getByRole("dialog", { name: "Booking details" })).toBeVisible();
    await m.waitForTimeout(400);
    await m.screenshot({ animations: "disabled", path: `${SHOTS}/F1-13-mobile-detail.png` });
  }
  await ctx.close();
});

test("the proxy still refuses development-only routes and other hospitals", async ({ page }) => {
  await signIn(page, REC);
  const r1 = await page.request.get("/api/bff/availability?department_code=GEN");
  expect(r1.status()).toBe(404);
  const r2 = await page.request.get("/api/bff/hospitals/11111111-2222-4333-8444-555555555555/appointments");
  expect(r2.status()).toBe(404);
  const r3 = await page.request.post("/api/bff/appointments", { data: {}, headers: { origin: "http://evil.test", "x-medicore-csrf": "1" } });
  expect(r3.status()).toBe(403);
});
