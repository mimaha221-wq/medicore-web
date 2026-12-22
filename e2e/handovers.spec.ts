import { test, expect, type Page } from "@playwright/test";
import { ADM, REC, SUP, SHOTS, signIn, watchConsole } from "./helpers";

// F2 Staff handovers, against the local development backend.
// Before running: python e2e/fixtures/make_handoffs.py --hospital <demo id> --reset
// (5 dummy WhatsApp chats handed to staff; made-up words and 0300-000xxxx numbers).
// Optional: E2E_OTHER_TICKET = a hand-off id made the same way in ANOTHER hospital.
const CHAT_READ = /\/api\/bff\/whatsapp\/handoffs\/[0-9a-f-]{36}$/;
const OTHER_TICKET = process.env.E2E_OTHER_TICKET ?? "";
const BACKEND = process.env.E2E_BACKEND_URL ?? "http://127.0.0.1:8000";

test.describe.configure({ mode: "serial" });
test.skip(!REC || !SUP || !ADM, "E2E_TOKEN, E2E_SUPERVISOR_TOKEN and E2E_ADMIN_TOKEN needed");

function countChatReads(page: Page) {
  const seen = { n: 0 };
  page.on("request", (r) => { if (r.method() === "GET" && CHAT_READ.test(new URL(r.url()).pathname)) seen.n++; });
  return seen;
}
const row = (page: Page, reason: string) => page.locator("tbody tr", { hasText: reason });
async function openRow(page: Page, reason: string) {
  await row(page, reason).getByRole("button", { name: /Open handover/ }).click();
  const d = page.getByRole("dialog", { name: /Handover #/ });
  await expect(d.getByText("Conversation history")).toBeVisible();
  return d;
}
async function shot(page: Page, name: string, full = true) {
  if (full) {
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    const vp = page.viewportSize()!;
    if (h > vp.height) await page.setViewportSize({ width: vp.width, height: Math.min(h, 3000) });
    await page.screenshot({ animations: "disabled", path: `${SHOTS}/${name}.png` });
    await page.setViewportSize(vp);
  } else {
    await page.screenshot({ animations: "disabled", path: `${SHOTS}/${name}.png` });
  }
}

test("queue page: real summary counts, table, filters, sorting; no chat is read until a click", async ({ page }) => {
  const problems = watchConsole(page);
  const reads = countChatReads(page);
  await signIn(page, REC);
  await page.goto("/en/handovers");
  await expect(page.getByRole("heading", { name: "Staff handovers", level: 1 })).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(5);
  await expect(page.getByText("Not available yet: the backend lists only open and in-progress handovers")).toBeVisible();
  // the cards are counted from the API's own answer
  const api = await page.evaluate(async () => (await (await fetch("/api/bff/whatsapp/handoffs?limit=500", { headers: { "x-medicore-csrf": "1" } })).json()) as { status: string; priority: string }[]);
  const card = (label: string) => page.locator("div.shadow-card", { has: page.getByText(label, { exact: true }) }).locator("p.tabular").first();
  await expect(card("Active handovers")).toHaveText(String(api.length));
  await expect(card("Waiting for staff")).toHaveText(String(api.filter((t) => t.status === "open").length));
  await expect(card("In progress")).toHaveText(String(api.filter((t) => t.status === "claimed").length));
  // created dates are shown DD/MM/YYYY and the date filter offers the loaded dates
  await expect(page.locator("tbody tr").first().locator("td").nth(5)).toHaveText(/^\d{2}\/\d{2}\/\d{4}, /);
  const today = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date());
  const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
  await page.getByLabel("Created on").selectOption(iso);
  await expect(page.getByLabel("Created on").locator("option:checked")).toHaveText(`${today} (5)`);
  await expect(page.locator("tbody tr")).toHaveCount(5);
  await page.getByLabel("Created on").selectOption("");
  // urgent first (backend order)
  await expect(page.locator("tbody tr").first()).toContainText("Emergency words");
  await expect(page.getByRole("button", { name: /^(New|Create) handover/ })).toHaveCount(0);
  await shot(page, "F2-01-main-en");

  await page.getByLabel("Priority").first().selectOption("urgent");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByLabel("Priority").first().selectOption("");
  await page.locator("#ho-q").fill("complaint");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.locator("#ho-q").fill("");
  await page.getByLabel("Status").first().selectOption("open");
  await page.getByLabel("Reason").first().selectOption("registration_issue");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await shot(page, "F2-02-filters-en", false);
  await page.getByLabel("Reason").first().selectOption("clinical_question");
  await expect(page.getByText("No handovers match these filters")).toBeVisible();
  await shot(page, "F2-03-no-results-en", false);
  await page.getByRole("button", { name: "Clear filters" }).first().click();
  await expect(page.locator("tbody tr")).toHaveCount(5);
  // sort by created (newest first): the emergency chat was made last by the fixture
  await page.getByRole("button", { name: /^Created/ }).click();
  await expect(page.getByRole("columnheader", { name: /Created/ })).toHaveAttribute("aria-sort", "descending");
  expect(reads.n, "no audited chat read without a click").toBe(0);
  expect(problems).toEqual([]);
});

test("loading, empty and error states (queue response held or stubbed in the browser)", async ({ page }) => {
  await signIn(page, REC);
  await page.route("**/api/bff/whatsapp/handoffs?*", async (r) => { await new Promise((x) => setTimeout(x, 4000)); await r.continue(); });
  await page.goto("/en/handovers");
  await expect(page.locator("[aria-busy=true]").first()).toBeVisible();
  await shot(page, "F2-04-loading-en", false);
  await page.unroute("**/api/bff/whatsapp/handoffs?*");
  await page.route("**/api/bff/whatsapp/handoffs?*", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await page.goto("/en/handovers");
  await expect(page.getByText("No handovers waiting")).toBeVisible();
  await shot(page, "F2-05-empty-en", false);
  await page.unroute("**/api/bff/whatsapp/handoffs?*");
  await page.route("**/api/bff/whatsapp/handoffs?*", (r) => r.fulfill({ status: 502, contentType: "application/json", body: JSON.stringify({ detail: { code: "backend_unreachable" } }) }));
  await page.goto("/en/handovers");
  await expect(page.getByText("Could not load handovers")).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});

test("receptionist: open, claim, blocked clinical reply, queued reply, hand back", async ({ page }) => {
  const problems = watchConsole(page);
  const reads = countChatReads(page);
  await signIn(page, REC);
  await page.goto("/en/handovers");
  const d = await openRow(page, "Patient asked for staff");
  expect(reads.n).toBe(1);
  await expect(d.getByText("I want to talk to a person please")).toBeVisible();
  await expect(d.getByText("Only a supervisor or admin can see which patient a chat is linked to.")).toBeVisible();
  await expect(d.getByText("Not available yet: handovers are not linked to bookings in the backend.")).toBeVisible();
  await expect(d.getByRole("button", { name: "Take over" })).toHaveCount(0);
  await shot(page, "F2-06-detail-en", false);

  // no reply before claiming: no text box in the browser, and the backend refuses too
  await expect(d.getByLabel(/Reply to the patient/)).toHaveCount(0);
  await expect(d.getByText("Urgent handover")).toHaveCount(0);
  const ref = (await d.getByRole("heading").first().textContent())!.replace(/.*#/, "").trim();
  const early = await page.evaluate(async (r) => {
    const q = (await (await fetch("/api/bff/whatsapp/handoffs?limit=500", { headers: { "x-medicore-csrf": "1" } })).json()) as { ticket_id: string }[];
    const id = q.find((t) => t.ticket_id.toUpperCase().startsWith(r))!.ticket_id;
    const res = await fetch(`/api/bff/whatsapp/handoffs/${id}/reply`, { method: "POST", headers: { "x-medicore-csrf": "1", "content-type": "application/json" }, body: JSON.stringify({ text: "hello" }) });
    return (await res.json()).detail.code;
  }, ref);
  expect(early).toBe("not_claimed");
  await d.getByRole("button", { name: "Claim chat" }).click();
  await expect(d.getByText("You claimed this chat.")).toBeVisible();
  const box = d.getByLabel("Reply to the patient (up to 1,000 characters)");
  await expect(box).toHaveAttribute("maxlength", "1000");
  await expect(d.getByText("0/1000")).toBeVisible();
  await box.fill("Take 2 tablets of paracetamol twice a day");
  await d.getByRole("button", { name: "Send reply" }).click();
  const confirm = page.getByRole("alertdialog", { name: "Send this reply on WhatsApp?" });
  await expect(confirm).toBeVisible();
  await expect(confirm.getByText("41 of 1,000 characters")).toBeVisible();
  await confirm.getByRole("button", { name: "Send reply" }).click();
  await expect(d.getByText("Not sent: this looks like clinical advice")).toBeVisible();
  await expect(d.getByText("41/1000")).toBeVisible();
  await expect(d.getByText("Dosage", { exact: true })).toBeVisible();
  await shot(page, "F2-07-reply-blocked-en", false);

  await box.fill("Thank you. A staff member will phone you today about the new time.");
  await d.getByRole("button", { name: "Send reply" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Send reply" }).click();
  await expect(d.getByText(/Reply saved to the outbox \(status: queued\)/)).toBeVisible();
  await expect(d.getByText("Thank you. A staff member will phone you today about the new time.")).toBeVisible();
  await shot(page, "F2-08-reply-queued-en", false);
  expect(reads.n, "the reply did not re-read (audit) the chat").toBe(1);

  await d.getByRole("button", { name: "Hand back to assistant" }).click();
  const c2 = page.getByRole("alertdialog", { name: "Hand this chat back to the assistant?" });
  await c2.getByRole("button", { name: "Cancel" }).click();
  await expect(c2).toHaveCount(0);
  await d.getByRole("button", { name: "Hand back to assistant" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Hand back" }).click();
  await expect(d.getByText(/Handed back to the assistant/)).toBeVisible();
  await expect(d.locator("dd", { hasText: "Handed back to assistant" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("tbody tr")).toHaveCount(4);
  // The only browser messages allowed are Chrome's own notes about the two refusals this test asks for
  // (409 reply before claiming, 422 blocked reply); they carry no message text.
  expect(problems.filter((p) => !/status of (409|422)/.test(p))).toEqual([]);
});

test("urgent emergency handover: urgent shown first, safety notice, no reply before claiming", async ({ page }) => {
  await signIn(page, REC);
  await page.goto("/en/handovers");
  await expect(page.locator("tbody tr").first()).toContainText("Urgent");
  const d = await openRow(page, "Emergency words");
  await expect(d.getByText("Urgent handover")).toBeVisible();
  await expect(d.getByText(/A WhatsApp reply never replaces emergency care/)).toBeVisible();
  await expect(d.getByLabel(/Reply to the patient/)).toHaveCount(0);
  await expect(d.getByRole("button", { name: "Claim chat" })).toBeVisible();
  await shot(page, "F2-18-emergency-detail-en", false);
});

test("closed reply window: only the follow-up template is offered", async ({ page }) => {
  await signIn(page, REC);
  await page.goto("/en/handovers");
  const d = await openRow(page, "Assistant unsure");
  await d.getByRole("button", { name: "Claim chat" }).click();
  await expect(d.getByText("The 24-hour reply window is closed. Use the follow-up template or phone the patient.")).toBeVisible();
  await expect(d.getByLabel(/Reply to the patient/)).toHaveCount(0);
  await d.getByRole("button", { name: "Send follow-up template" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Send follow-up" }).click();
  // Whatever the backend decides (saved, skipped, or refused) is shown as it said.
  await expect(d.getByRole("status").or(d.getByRole("alert")).first()).toBeVisible();
  await shot(page, "F2-09-follow-up-en", false);
});

test("permissions: claim by others, takeover only for supervisors, backend refuses forced claims", async ({ page, browser }) => {
  // supervisor claims one chat from the table
  const sup = await browser.newPage();
  await signIn(sup, SUP);
  await sup.goto("/en/handovers");
  await row(sup, "Registration issue").getByRole("button", { name: "Claim" }).click();
  await expect(sup.getByText(/You claimed this chat/)).toBeVisible();

  // receptionist: no takeover button; the backend refuses a forced claim and a release
  await signIn(page, REC);
  await page.goto("/en/handovers");
  await row(page, "Complaint").getByRole("button", { name: "Claim" }).click();
  await expect(page.getByText(/You claimed this chat/)).toBeVisible();
  const d = await openRow(page, "Registration issue");
  await expect(d.getByText(/dev-sup-1 is handling this chat/)).toBeVisible();
  await expect(d.getByText(/Only a supervisor or admin can take over/)).toBeVisible();
  await expect(d.getByRole("button", { name: "Take over" })).toHaveCount(0);
  await expect(d.getByLabel(/Reply to the patient/)).toHaveCount(0);
  const id = (await d.getByRole("heading").first().textContent())!.replace(/.*#/, "");
  const full = await page.evaluate(async (ref) => {
    const r = await fetch("/api/bff/whatsapp/handoffs?limit=500", { headers: { "x-medicore-csrf": "1" } });
    return ((await r.json()) as { ticket_id: string }[]).find((t) => t.ticket_id.toUpperCase().startsWith(ref))!.ticket_id;
  }, id);
  const forced = await page.evaluate(async (tid) => (await fetch(`/api/bff/whatsapp/handoffs/${tid}/claim`, {
    method: "POST", headers: { "x-medicore-csrf": "1", "content-type": "application/json" }, body: JSON.stringify({ force: true }) })).json().then((b) => b), full);
  expect(forced.detail.code).toBe("takeover_needs_supervisor");
  const rel = await page.evaluate(async (tid) => (await fetch(`/api/bff/whatsapp/handoffs/${tid}/release`, {
    method: "POST", headers: { "x-medicore-csrf": "1", "content-type": "application/json" }, body: "{}" })).json(), full);
  expect(rel.detail.code).toBe("claimed_by_someone_else");
  const settings = await page.evaluate(async () => (await fetch("/api/bff/whatsapp/handoff-settings", { headers: { "x-medicore-csrf": "1" } })).status);
  expect(settings).toBe(403);
  await page.keyboard.press("Escape");
  await expect(page.getByText("Handover settings are visible to supervisors and admins.")).toBeVisible();

  // supervisor takes over the receptionist's chat, checks the linked patient, then closes it
  await sup.reload();
  const sd = await openRow(sup, "Complaint");
  await expect(sd.getByText(/dev-rec-1 is handling this chat/)).toBeVisible();
  await sd.getByRole("button", { name: "Take over" }).click();
  await expect(sup.getByRole("alertdialog", { name: "Take over this chat?" })).toContainText("dev-rec-1");
  await shot(sup, "F2-10-takeover-confirm-en", false);
  await sup.getByRole("alertdialog").getByRole("button", { name: "Take over" }).click();
  await expect(sd.getByText("You took over this chat.")).toBeVisible();
  await sd.getByRole("button", { name: "Check linked patient" }).click();
  await expect(sd.getByText("This WhatsApp contact is not linked to a patient record.")).toBeVisible();
  await shot(sup, "F2-11-assigned-supervisor-en", false);
  await sd.getByRole("button", { name: "Close handover" }).click();
  await sup.getByRole("alertdialog").getByRole("button", { name: "Close handover" }).click();
  await expect(sd.getByText(/Handover closed/)).toBeVisible();
  await sup.close();
});

test("tenant isolation: another hospital's hand-off is not reachable", async ({ page, request }) => {
  await signIn(page, REC);
  await page.goto("/en/handovers");
  // through this app: the hospital always comes from the session, so a foreign ticket id is simply not found
  if (OTHER_TICKET) {
    const st = await page.evaluate(async (tid) => (await fetch(`/api/bff/whatsapp/handoffs/${tid}`, { headers: { "x-medicore-csrf": "1" } })).status, OTHER_TICKET);
    expect(st).toBe(404);
  }
  // straight at the backend: a receptionist token for hospital A on hospital B's path is refused
  const r = await request.get(`${BACKEND}/api/v1/hospitals/${process.env.E2E_OTHER_HOSPITAL ?? "0cca0088-011a-41f7-908e-199979912798"}/whatsapp/handoffs`, { headers: { authorization: `Bearer ${REC}` } });
  expect(r.status()).toBe(403);
  // a path the allowlist does not know is refused by this app
  const bad = await page.evaluate(async () => (await fetch("/api/bff/whatsapp/handoffs/not-a-uuid", { headers: { "x-medicore-csrf": "1" } })).status);
  expect(bad).toBe(404);
});

test("admin edits handover settings with validation; supervisor sees them read-only", async ({ page, browser }) => {
  const sup = await browser.newPage();
  await signIn(sup, SUP);
  await sup.goto("/en/handovers");
  await expect(sup.getByText("Only an admin can change these settings.")).toBeVisible();
  await expect(sup.getByRole("button", { name: "Edit" })).toHaveCount(0);
  await sup.close();

  await signIn(page, ADM);
  await page.goto("/en/handovers");
  await page.getByRole("button", { name: "Edit" }).click();
  const minutes = page.getByLabel("Minutes before the “still waiting” message");
  const before = await minutes.inputValue();
  await minutes.fill("70");
  await expect(page.getByText("The delay must be 5 to 60 minutes.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save settings" })).toBeDisabled();
  await minutes.fill("20");
  await page.getByLabel("Desk hours shown to patients").fill("Take 2 tablets daily");
  await page.getByRole("button", { name: "Save settings" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Desk hours: one line, up to 120 characters, opening times only.")).toBeVisible();
  await page.getByLabel("Desk hours shown to patients").fill("Mon–Sat 9 am – 5 pm");
  await shot(page, "F2-12-settings-admin-en", false);
  await page.getByRole("button", { name: "Save settings" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved.")).toBeVisible();
  await expect(page.getByText("Mon–Sat 9 am – 5 pm")).toBeVisible();
  // put the dummy hospital back as it was
  await page.getByRole("button", { name: "Edit" }).click();
  await minutes.fill(before);
  await page.getByLabel("Desk hours shown to patients").fill("");
  await page.getByRole("button", { name: "Save settings" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved.")).toBeVisible();
});

test("mobile and tablet layouts", async ({ page }) => {
  await signIn(page, REC);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/handovers");
  await expect(page.locator("ul.md\\:hidden li").first()).toBeVisible();
  await expect(page.locator("table")).toBeHidden();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow, "no sideways scrolling on a phone").toBe(false);
  await shot(page, "F2-13-mobile-list-en");
  await page.locator("ul.md\\:hidden li").first().getByRole("button", { name: /Open handover/ }).click();
  await expect(page.getByRole("dialog").getByText("Conversation history")).toBeVisible();
  await shot(page, "F2-14-mobile-detail-en", false);
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto("/en/handovers");
  await expect(page.locator("table")).toBeVisible();
  const overflowT = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflowT).toBe(false);
  await expect(page.getByRole("columnheader", { name: "Assigned to" })).toBeVisible();
  const wrapOverflow = await page.evaluate(() => { const w = document.querySelector("table")!.parentElement!; return w.scrollWidth > w.clientWidth; });
  expect(wrapOverflow, "the whole table, including Actions, fits on a tablet").toBe(false);
  const cut = await page.evaluate(() => [...document.querySelectorAll("tbody td span[title]")].filter((e) => e.scrollWidth > e.clientWidth + 1).length);
  expect(cut, "staff ids are not cut off").toBe(0);
  await shot(page, "F2-15-tablet-en", false);
});

test("Urdu, right to left", async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page, REC, "ur");
  await page.goto("/ur/handovers");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: "عملے کو منتقل چیٹس", level: 1 })).toBeVisible();
  await shot(page, "F2-16-main-ur");
  await page.locator("tbody tr").first().getByRole("button").last().click();
  await expect(page.getByRole("dialog").getByText("گفتگو کی تاریخ")).toBeVisible();
  await shot(page, "F2-17-detail-ur", false);
  expect(problems).toEqual([]);
});
