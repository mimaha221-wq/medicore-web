import { test, expect } from "@playwright/test";
import { REC, SUP, SHOTS, signIn, watchConsole } from "./helpers";

test.skip(!REC, "E2E_TOKEN not set");

test("sign-in page", async ({ page }) => {
  const problems = watchConsole(page);
  await page.goto("/en/sign-in");
  await expect(page.getByRole("heading", { name: "Sign in to MediCore" })).toBeVisible();
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/01-sign-in-en.png` });
  expect(problems).toEqual([]);
});

test("receptionist: sign in, live backend card, no token in the browser", async ({ page, context }) => {
  const problems = watchConsole(page);
  await signIn(page, REC);
  await expect(page.getByText("Connected to the MediCore backend")).toBeVisible();
  await expect(page.getByText("Supervisors and admins can see the switch state.")).toBeVisible();
  const cookies = await context.cookies();
  const s = cookies.find((c) => c.name.endsWith("mc_session"))!;
  expect(s.httpOnly).toBe(true);
  expect(s.sameSite).toBe("Strict");
  expect(s.value).not.toContain(REC.split(".")[1]);
  expect(await page.evaluate(() => document.cookie)).not.toContain("mc_session");
  expect(await page.content()).not.toContain(REC);
  // F5: the "Coming next" card was replaced by the full dashboard
  await expect(page.getByText("Coming next")).toHaveCount(0);
  await expect(page.getByTestId("kpis")).toBeVisible();
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/02-dashboard-en.png`, fullPage: true });
  // F6: Patients and Doctors are real screens; Reports stays a placeholder
  await page.getByRole("link", { name: "Patients" }).first().click();
  await expect(page.getByRole("heading", { name: "Find a patient" })).toBeVisible();
  await page.getByRole("link", { name: "Reports" }).click();
  await expect(page.getByRole("heading", { name: "Reports" })).toBeVisible();
  await expect(page.getByText("Not available yet")).toBeVisible();
  await page.getByRole("link", { name: "Audit logs" }).click();
  await expect(page.getByText("Not available yet")).toBeVisible();
  expect(problems).toEqual([]);
});

test("Urdu: right-to-left dashboard and gallery", async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, REC);
  await page.getByRole("link", { name: "اردو" }).click();
  await expect(page).toHaveURL(/\/ur\/dashboard$/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByText("میڈی کور بیک اینڈ سے رابطہ قائم ہے")).toBeVisible();
  await expect(page.getByRole("heading", { name: "آج کا شیڈول" })).toBeVisible();
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/03-dashboard-ur.png`, fullPage: true });
  await page.goto("/ur/gallery");
  await expect(page.getByRole("heading", { name: "اجزاء کی نمائش" })).toBeVisible();
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/05-gallery-ur.png`, fullPage: true });
  expect(problems).toEqual([]);
});

test("gallery in English", async ({ page }) => {
  await signIn(page, REC);
  await page.goto("/en/gallery");
  await expect(page.getByRole("switch", { name: "WhatsApp sending" })).toHaveAttribute("aria-disabled", "true");
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/04-gallery-en.png`, fullPage: true });
});

test("supervisor sees the real switch state (all off)", async ({ page }) => {
  test.skip(!SUP, "E2E_SUPERVISOR_TOKEN not set");
  await signIn(page, SUP);
  const panel = page.locator("aside").filter({ hasText: "Live switches" }).first();
  await expect(panel.getByText("WhatsApp sending")).toBeVisible();
  await expect(panel.getByText("Off")).toHaveCount(2);
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/06-dashboard-supervisor.png` });
});

test("mobile: bottom tabs and drawer", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await signIn(page, REC);
  await expect(page.getByRole("navigation", { name: "Quick" })).toBeVisible();
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/07-mobile-dashboard.png` });
  await page.getByRole("button", { name: "More", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/08-mobile-drawer.png` });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await ctx.close();
});

test("sign out clears the session", async ({ page, context }) => {
  await signIn(page, REC);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/en\/sign-in$/);
  expect((await context.cookies()).find((c) => c.name.endsWith("mc_session"))).toBeUndefined();
  await page.goto("/en/dashboard");
  await expect(page).toHaveURL(/\/en\/sign-in$/);
});
