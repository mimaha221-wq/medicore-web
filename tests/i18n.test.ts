import { describe, it, expect } from "vitest";
import en from "@/messages/en.json";
import ur from "@/messages/ur.json";
import { dirOf, isLocale } from "@/i18n/routing";

type Tree = { [k: string]: string | Tree };
const flat = (o: Tree, p = ""): Record<string, string> =>
  Object.fromEntries(Object.entries(o).flatMap(([k, v]) => typeof v === "string" ? [[p + k, v]] : Object.entries(flat(v, `${p}${k}.`))));
const E = flat(en as Tree), U = flat(ur as Tree);
const vars = (s: string) => [...s.matchAll(/\{(\w+)\s*[,}]/g)].map((m) => m[1]).sort();

describe("translations", () => {
  it("English and Urdu have the same keys", () => {
    expect(Object.keys(U).sort()).toEqual(Object.keys(E).sort());
  });
  it("no message is empty", () => {
    for (const [k, v] of Object.entries({ ...E, ...U })) expect(v.trim(), k).not.toBe("");
  });
  it("placeholders match in both languages", () => {
    for (const k of Object.keys(E)) expect(vars(U[k]), k).toEqual(vars(E[k]));
  });
  it("Urdu messages are written in Urdu script (except the token example and the dash)", () => {
    const latinOnly = Object.entries(U).filter(([k, v]) => !/[؀-ۿ]/.test(v) && !["signIn.tokenPlaceholder", "appt.detail.none"].includes(k));
    expect(latinOnly).toEqual([]);
  });
  it("Urdu is right-to-left, English left-to-right", () => {
    expect(dirOf("ur")).toBe("rtl");
    expect(dirOf("en")).toBe("ltr");
    expect(isLocale("ur")).toBe(true);
    expect(isLocale("fr")).toBe(false);
  });
  it("every appointment status and source has a label", async () => {
    const { APPOINTMENT_STATUSES, SOURCES } = await import("@/components/ui/StatusChip");
    for (const s of APPOINTMENT_STATUSES) { expect(E[`status.${s}`]).toBeTruthy(); expect(U[`status.${s}`]).toBeTruthy(); }
    for (const s of SOURCES) { expect(E[`source.${s}`]).toBeTruthy(); expect(U[`source.${s}`]).toBeTruthy(); }
  });
});
