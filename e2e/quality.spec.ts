import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { ADM, REC, SHOTS, signIn, watchConsole } from "./helpers";
import { sql, DEMO_HOSPITAL } from "./db";

// F7 quality gate: accessibility (axe-core, WCAG 2.1 A and AA rules), no sideways
// overflow, security headers, session expiry, offline handling and keyboard basics,
// on every screen, in English and Urdu, at desktop, tablet and phone sizes.
// Read-only: it opens screens and dialogs but never saves anything.
test.describe.configure({ mode: "serial" });
test.skip(!ADM || !REC, "E2E_ADMIN_TOKEN and E2E_TOKEN needed (see INTEGRATION-TEST-GUIDE.md)");

const SIZES = [[1440, 1000, "desktop"], [820, 1180, "tablet"], [390, 844, "mobile"]] as const;
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const doctorId = () => sql(`select id from doctors where hospital_id='${DEMO_HOSPITAL}' order by id limit 1`);
const VIEWS = (doc: string) => ["dashboard", "appointments", "appointments?view=week", "appointments?view=month", "appointments?view=queue",
  "handovers", "whatsapp", "patients", `doctors?doctor=${doc}`, "doctors?tab=closures", "reports", "audit", "settings", "gallery"];

async function axe(page: Page, include?: string) {
  const b = new AxeBuilder({ page }).withTags(TAGS);
  if (include) b.include(include);
  const r = await b.analyze();
  return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`);
}
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
  await expect(page.locator(".skeleton")).toHaveCount(0, { timeout: 15_000 }).catch(() => undefined);
}

for (const locale of ["en", "ur"] as const) {
  test(`every screen, ${locale}: no accessibility violations and no sideways overflow at 3 sizes`, async ({ page }) => {
    test.setTimeout(600_000);
    const problems = watchConsole(page);
    await signIn(page, ADM, locale);
    const found: string[] = [];
    const doc = doctorId();
    for (const [w, h, size] of SIZES) {
      await page.setViewportSize({ width: w, height: h });
      for (const v of VIEWS(doc)) {
        await page.goto(`/${locale}/${v}`);
        await settle(page);
        await expect(page.locator("html")).toHaveAttribute("dir", locale === "ur" ? "rtl" : "ltr");
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        const o = await overflow(page);
        if (o > 0) found.push(`${size} ${v}: page is ${o}px wider than the screen`);
        for (const a of await axe(page)) found.push(`${size} ${v}: ${a}`);
      }
    }
    expect(found).toEqual([]);
    expect(problems).toEqual([]);
  });
}

test("sign-in page: accessible in both languages and sizes", async ({ page }) => {
  for (const locale of ["en", "ur"]) for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`/${locale}/sign-in`);
    expect(await axe(page)).toEqual([]);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  }
});

test("dialogs: booking sheet and confirmation are accessible, trap focus and give it back", async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, REC);
  await page.goto("/en/appointments");
  await settle(page);
  const opener = page.getByRole("button", { name: "New booking" });
  await opener.click();
  const sheet = page.getByRole("dialog", { name: "New booking" });
  await expect(sheet).toBeVisible();
  expect(await axe(page, "[role=dialog]")).toEqual([]);
  // Tab never leaves the dialog
  for (let i = 0; i < 15; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest("[role=dialog]"))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(opener).toBeFocused();
  // Doctors: a remove confirmation (admin page, demo hospital, cancelled without saving)
  await page.context().clearCookies();
  await signIn(page, ADM);
  await page.goto(`/en/doctors?doctor=${doctorId()}`);
  await settle(page);
  const remove = page.getByTestId("schedule-table").getByRole("button", { name: /Remove clinic hours/ }).first();
  await remove.click();
  const dlg = page.getByRole("alertdialog");
  await expect(dlg.getByRole("button", { name: "Cancel" })).toBeFocused();
  expect(await axe(page, "[role=alertdialog]")).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(dlg).toHaveCount(0);
  await expect(remove).toBeFocused(); // focus goes back to the button that opened it
  expect(problems).toEqual([]);
});

test("keyboard: the first Tab reaches 'Skip to main content', which moves focus past the menu", async ({ page }) => {
  await signIn(page, REC);
  await page.goto("/en/patients");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);
});

test("security headers, robots and no token in browser storage", async ({ page, request }) => {
  const res = await request.get("/en/sign-in");
  const h = res.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["content-security-policy"]).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["strict-transport-security"]).toContain("max-age=");
  expect(h["referrer-policy"]).toBe("same-origin");
  expect(h["cross-origin-opener-policy"]).toBe("same-origin");
  expect(h["cross-origin-resource-policy"]).toBe("same-origin");
  expect(h["x-robots-tag"]).toBe("noindex, nofollow");
  expect(h["x-powered-by"]).toBeUndefined();
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /");
  await signIn(page, REC);
  await page.goto("/en/patients");
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
  expect(stored).not.toContain(REC.split(".")[1]);
  expect(stored).not.toMatch(/eyJ[A-Za-z0-9_-]{10,}\./);
  // The proxy: a route outside the allowlist is 404 without reaching the backend; a write without the CSRF header is 403.
  const out = await page.evaluate(async () => {
    const a = await fetch("/api/bff/dev/availability");
    const b = await fetch("/api/bff/closures", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    return [a.status, a.headers.get("cache-control"), b.status, (await b.json()).detail.code];
  });
  expect(out).toEqual([404, "no-store", 403, "csrf_header_missing"]);
});

test("expired or broken session: the next request sends the person to sign in with a clear note", async ({ page }) => {
  await signIn(page, REC);
  await page.goto("/en/appointments");
  await settle(page);
  const cookies = await page.context().cookies();
  const s = cookies.find((c) => c.name.endsWith("mc_session"))!;
  await page.context().addCookies([{ ...s, value: "broken" }]);
  await page.getByRole("button", { name: "Next" }).first().click();
  await expect(page).toHaveURL(/\/en\/sign-in\?expired=1$/);
  await expect(page.getByText("Your session ended, so you were signed out. Please sign in again.")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/F7-09-session-ended-mobile-en.png` });
});

test("offline: a banner says so, and a failed load says the connection was lost (nothing retried in the background)", async ({ page, context }) => {
  await signIn(page, REC);
  await page.goto("/en/patients");
  await settle(page);
  const searches = () => Number(sql(`select count(*) from audit_logs where hospital_id='${DEMO_HOSPITAL}' and action='patient.search'`));
  const before = searches();
  await context.setOffline(true);
  await expect(page.getByTestId("offline-banner")).toBeVisible();
  await page.getByLabel("Mobile number or MR number").fill("MR-DEMO-1002");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByText("The connection was lost.", { exact: false })).toBeVisible();
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/F7-10-offline-en.png` });
  await context.setOffline(false);
  await expect(page.getByTestId("offline-banner")).toHaveCount(0);
  await page.waitForTimeout(1500);
  expect(searches()).toBe(before); // the failed search was not sent later in the background
});

test("final screenshots: desktop and mobile, English and Urdu", async ({ page }) => {
  test.setTimeout(300_000);
  await signIn(page, ADM);
  const shots: [string, string, string][] = [
    ["dashboard", "F7-01-dashboard", "en"], ["appointments?view=week", "F7-02-appointments-week", "en"],
    ["handovers", "F7-03-handovers", "en"], ["whatsapp", "F7-04-whatsapp", "en"],
    ["patients", "F7-05-patients", "en"], [`doctors?doctor=${doctorId()}`, "F7-06-doctors", "en"],
    ["settings", "F7-07-settings", "en"], ["dashboard", "F7-08-dashboard", "ur"],
    ["appointments?view=month", "F7-11-month", "ur"], ["reports", "F7-12-reports", "en"],
  ];
  for (const [w, h, size] of [[1440, 1000, "desktop"], [390, 844, "mobile"]] as const) {
    await page.setViewportSize({ width: w, height: h });
    for (const [v, name, loc] of shots) {
      await page.goto(`/${loc}/${v}`);
      await settle(page);
      await page.screenshot({ animations: "disabled", path: `${SHOTS}/${name}-${size}-${loc}.png`, fullPage: size === "desktop" });
    }
  }
});
