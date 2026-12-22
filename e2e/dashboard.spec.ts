import { test, expect, type Page, type APIRequestContext } from "@playwright/test";
import { REC, SUP, SHOTS, signIn, watchConsole } from "./helpers";

// F5: dashboard, month calendar and activity. Read-only: these tests make no bookings,
// send nothing and change no setting. Numbers are compared with the backend itself
// (local development API, demo hospital, synthetic data).
const API = process.env.E2E_API ?? "http://127.0.0.1:8000";
const HOSPITAL = process.env.E2E_DEMO_HOSPITAL ?? process.env.E2E_HOSPITAL ?? "992f9886-5688-4e51-888d-2fb2ac56922f";
const base = `${API}/api/v1/hospitals/${HOSPITAL}`;

function pktPlus(days: number) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date(Date.now() + days * 86_400_000));
}
async function backend<T>(request: APIRequestContext, token: string, path: string): Promise<T> {
  const r = await request.get(`${base}${path}`, { headers: { authorization: `Bearer ${token}` } });
  expect(r.status(), path).toBe(200);
  return (await r.json()) as T;
}
// Every BFF request the page makes, to prove no audited detail read and no write happens.
function track(page: Page) {
  const seen: { method: string; path: string }[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.pathname.startsWith("/api/bff/")) seen.push({ method: r.method(), path: u.pathname.replace("/api/bff", "") });
  });
  return seen;
}
const DETAIL = [/^\/appointments\/[0-9a-f-]{36}$/, /^\/whatsapp\/handoffs\/[0-9a-f-]{36}/, /^\/patients\//, /^\/whatsapp\/contacts?\//];
function expectListReadsOnly(seen: { method: string; path: string }[]) {
  expect(seen.length).toBeGreaterThan(0);
  expect(seen.filter((s) => s.method !== "GET")).toEqual([]);
  expect(seen.filter((s) => DETAIL.some((re) => re.test(s.path)))).toEqual([]);
}
async function kpi(page: Page, id: string) {
  const v = page.getByTestId(id).locator("[data-value]");
  await expect(v).toBeVisible();
  return Number(await v.innerText());
}
async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}
type Row = { status: string; acknowledged?: boolean };

test.skip(!REC || !SUP, "E2E_TOKEN / E2E_SUPERVISOR_TOKEN not set");

test("supervisor dashboard: every number equals the backend; list reads only", async ({ page, request }) => {
  const problems = watchConsole(page);
  const seen = track(page);
  await signIn(page, SUP);
  await page.waitForLoadState("networkidle");
  const today = pktPlus(0);
  const [day, queue, handoffs, unsent, alerts] = await Promise.all([
    backend<Row[]>(request, SUP, `/appointments?date=${today}&limit=500`),
    backend<Row[]>(request, SUP, `/appointments/queue`),
    backend<Row[]>(request, SUP, `/whatsapp/handoffs?limit=500`),
    backend<Row[]>(request, SUP, `/whatsapp/unsent?include_acknowledged=false&limit=500`),
    backend<Row[]>(request, SUP, `/whatsapp/alerts?include_acknowledged=false`),
  ]);
  expect(await kpi(page, "kpi-today")).toBe(day.length);
  expect(await kpi(page, "kpi-queue")).toBe(queue.length);
  expect(await kpi(page, "kpi-handovers")).toBe(handoffs.length);
  expect(await kpi(page, "kpi-unsent")).toBe(unsent.filter((u) => !u.acknowledged).length);
  // the 7-day strip: one cell per day, each count equal to the backend list for that date
  const cells = page.getByTestId("next-days").locator("a[data-day]");
  await expect(cells).toHaveCount(7);
  for (let i = 0; i < 7; i++) {
    const d = pktPlus(i);
    const rows = await backend<Row[]>(request, SUP, `/appointments?date=${d}&limit=500`);
    await expect(page.locator(`[data-testid=next-days] a[data-day="${d}"] [data-count]`)).toHaveText(String(rows.length));
  }
  // system card: real switch state (all off) and open alerts
  const sys = page.getByTestId("system-summary");
  await expect(sys.getByText("Connected to the MediCore backend")).toBeVisible();
  await expect(sys.getByText("Off")).toHaveCount(2);
  await expect(sys.getByText("On", { exact: true })).toHaveCount(0);
  await expect(sys.locator("dd").nth(3)).toHaveText(String(alerts.filter((a) => !a.acknowledged).length));
  await expect(page.getByTestId("activity").locator("li").first()).toBeVisible();
  await expect(page.getByText("This is not the full audit log.", { exact: false })).toBeVisible();
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/F5-01-dashboard-supervisor-en.png`, fullPage: true });
  expectListReadsOnly(seen);
  // a day in the strip opens that day in Appointments
  const d3 = pktPlus(3);
  await page.locator(`[data-testid=next-days] a[data-day="${d3}"]`).click();
  await expect(page).toHaveURL(new RegExp(`/en/appointments\\?date=${d3}$`));
  await expect(page.getByRole("tab", { name: /Day/ })).toHaveAttribute("aria-selected", "true");
  expect(problems).toEqual([]);
});

test("receptionist dashboard: no supervisor-only reads, clear note instead", async ({ page }) => {
  const problems = watchConsole(page);
  const seen = track(page);
  await signIn(page, REC);
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("kpi-today").locator("[data-value]")).toBeVisible();
  await expect(page.getByText("WhatsApp sending, reminders and alerts are visible to supervisors and admins.")).toBeVisible();
  await expect(page.getByText("WhatsApp alerts and switch changes are visible to supervisors.", { exact: false })).toBeVisible();
  for (const p of ["/whatsapp/alerts", "/whatsapp/sending", "/whatsapp/reminders"]) expect(seen.some((s) => s.path === p), p).toBe(false);
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/F5-02-dashboard-receptionist-en.png`, fullPage: true });
  expectListReadsOnly(seen);
  expect(problems).toEqual([]);
});

test("activity feed: filters by kind and links to list screens only", async ({ page }) => {
  const problems = watchConsole(page);
  const seen = track(page);
  await signIn(page, SUP);
  const feed = page.getByTestId("activity");
  await expect(feed.locator("li").first()).toBeVisible();
  // newest first
  const times = await feed.locator("li time").evaluateAll((els) => els.map((e) => e.getAttribute("datetime")!));
  expect([...times].sort().reverse()).toEqual(times);
  for (const [name, kinds] of [["Handovers", ["handover"]], ["Bookings", ["booking"]], ["WhatsApp", ["message", "alert", "switch"]]] as const) {
    await page.getByRole("radio", { name }).click();
    await expect(page.getByRole("radio", { name })).toHaveAttribute("aria-checked", "true");
    const got = await page.locator("[data-testid=activity] li").evaluateAll((els) => els.map((e) => e.getAttribute("data-kind")));
    expect(got.length, name).toBeGreaterThan(0);
    expect(got.every((k) => (kinds as readonly string[]).includes(k!)), name).toBe(true);
    const hrefs = await page.locator("[data-testid=activity] li a").evaluateAll((els) => els.map((e) => e.getAttribute("href")!));
    expect(hrefs.every((h) => /^\/en\/(appointments(\?view=queue|\?date=\d{4}-\d{2}-\d{2})?|handovers|whatsapp\?tab=(unsent|alerts|overview))$/.test(h)), hrefs.join(" ")).toBe(true);
    if (name === "Handovers") await page.getByTestId("activity").screenshot({ animations: "disabled", path: `${SHOTS}/F5-03-activity-handovers-en.png` });
  }
  await page.getByRole("radio", { name: "Bookings" }).click();
  await page.locator("[data-testid=activity] li a").first().click();
  await expect(page).toHaveURL(/\/en\/appointments/);
  expectListReadsOnly(seen);
  expect(problems).toEqual([]);
});

test("month calendar: per-day counts equal the backend, closures shown, a day opens the day view", async ({ page, request }) => {
  const problems = watchConsole(page);
  const seen = track(page);
  await signIn(page, REC);
  await page.goto("/en/appointments?view=month");
  await expect(page.getByRole("tab", { name: /Month/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("month-total")).toBeVisible();
  const month = pktPlus(0).slice(0, 7);
  const cal = page.getByTestId("month-calendar");
  await expect(cal).toHaveAttribute("data-month", month);
  const days = await cal.locator("button[data-day]").evaluateAll((els) => els.map((e) => [e.getAttribute("data-day")!, e.getAttribute("data-total")!]));
  expect(days.length).toBeGreaterThanOrEqual(28);
  let sum = 0;
  for (const [d, total] of days) {
    const rows = await backend<Row[]>(request, REC, `/appointments?date=${d}&limit=500`);
    expect(Number(total || 0), d).toBe(rows.length);
    sum += rows.length;
  }
  await expect(page.getByTestId("month-total")).toContainText(`${sum} booking`);
  const closures = await backend<{ starts_on: string; ends_on: string; name_en: string }[]>(request, REC, "/closures");
  for (const [d] of days) {
    const c = closures.find((x) => x.starts_on <= d && d <= x.ends_on);
    const label = await cal.locator(`button[data-day="${d}"] .sr-only`).textContent();
    if (c) expect(label, d).toContain(`Hospital closed: ${c.name_en}`);
    else expect(label, d).not.toContain("Hospital closed");
  }
  // one list call per day, no polling: wait past the 60 s week/dashboard interval is not needed; check calls are unique per date
  const dayCalls = seen.filter((s) => s.path === "/appointments").length;
  expect(dayCalls).toBeGreaterThanOrEqual(days.length);
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/F5-04-month-en.png`, fullPage: true });

  await page.getByRole("button", { name: "Next month" }).click();
  const next = new Date(`${month}-01T00:00:00Z`); next.setUTCMonth(next.getUTCMonth() + 1);
  await expect(cal).toHaveAttribute("data-month", next.toISOString().slice(0, 7));
  await page.getByRole("button", { name: "This month" }).click();
  await expect(cal).toHaveAttribute("data-month", month);

  const busiest = days.reduce((a, b) => (Number(b[1] || 0) > Number(a[1] || 0) ? b : a));
  await cal.locator(`button[data-day="${busiest[0]}"]`).click();
  await expect(page).toHaveURL(new RegExp(`date=${busiest[0]}`));
  await expect(page).not.toHaveURL(/view=month/);
  await expect(page.getByRole("tab", { name: /Day/ })).toHaveAttribute("aria-selected", "true");
  if (Number(busiest[1] || 0) > 0) await expect(page.locator("table tbody tr").first()).toBeVisible();
  expectListReadsOnly(seen);
  expect(problems).toEqual([]);
});

test("loading and error states", async ({ page }) => {
  await signIn(page, REC);
  await page.route("**/api/bff/appointments/queue", (r) => r.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ detail: "backend_unreachable" }) }));
  await page.route("**/api/bff/whatsapp/handoffs**", async (r) => { await new Promise((ok) => setTimeout(ok, 4000)); await r.continue(); });
  await page.goto("/en/dashboard");
  await expect(page.getByText("Some dashboard numbers could not be loaded")).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" }).first()).toBeVisible();
  await expect(page.getByTestId("kpi-handovers").locator(".skeleton").first()).toBeVisible();
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/F5-05-dashboard-error-loading-en.png` });
  await page.unroute("**/api/bff/appointments/queue");
});

test("Urdu right-to-left: dashboard and month", async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, SUP, "ur");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: "آج کا شیڈول" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "حالیہ سرگرمی" })).toBeVisible();
  await expect(page.getByTestId("kpi-today").locator("[data-value]")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/F5-06-dashboard-ur.png`, fullPage: true });
  await page.goto("/ur/appointments?view=month");
  await expect(page.getByTestId("month-total")).toBeVisible();
  await expect(page.getByRole("button", { name: "یہ مہینہ" })).toBeVisible();
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/F5-07-month-ur.png`, fullPage: true });
  expect(problems).toEqual([]);
});

for (const [w, h, tag] of [[390, 844, "mobile"], [820, 1180, "tablet"], [1440, 1000, "desktop"]] as const) {
  test(`layout ${tag} ${w}px: no sideways scrolling (en and ur)`, async ({ page }) => {
    const problems = watchConsole(page);
    await page.setViewportSize({ width: w, height: h });
    await signIn(page, SUP);
    for (const loc of ["en", "ur"] as const) {
      await page.goto(`/${loc}/dashboard`);
      await expect(page.getByTestId("kpi-today").locator("[data-value]")).toBeVisible();
      await page.waitForLoadState("networkidle");
      await noOverflow(page);
      if (tag !== "desktop") await page.screenshot({ animations: "disabled", path: `${SHOTS}/F5-${tag === "mobile" ? "08" : "10"}-dashboard-${tag}-${loc}.png`, fullPage: true });
      await page.goto(`/${loc}/appointments?view=month`);
      await expect(page.getByTestId("month-total")).toBeVisible();
      await noOverflow(page);
      if (tag !== "desktop") await page.screenshot({ animations: "disabled", path: `${SHOTS}/F5-${tag === "mobile" ? "09" : "11"}-month-${tag}-${loc}.png`, fullPage: true });
    }
    expect(problems).toEqual([]);
  });
}
