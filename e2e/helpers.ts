import { expect, type Page } from "@playwright/test";

export const REC = process.env.E2E_TOKEN ?? "";
export const SUP = process.env.E2E_SUPERVISOR_TOKEN ?? "";
export const ADM = process.env.E2E_ADMIN_TOKEN ?? "";
export const SHOTS = process.env.E2E_SHOTS ?? "e2e-results";

export function watchConsole(page: Page) {
  const problems: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  page.on("pageerror", (e) => problems.push(String(e)));
  page.on("response", (r) => { if (r.status() === 404 || r.status() >= 500) problems.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  return problems;
}

export async function signIn(page: Page, token: string, locale = "en") {
  await page.goto(`/${locale}/dashboard`);
  await expect(page).toHaveURL(new RegExp(`/${locale}/sign-in$`));
  await page.locator("#token").fill(token);
  await page.locator("form button[type=submit]").click();
  await expect(page).toHaveURL(new RegExp(`/${locale}/dashboard$`));
}
