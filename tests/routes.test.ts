import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { STAFF_ROUTES, matchRoute, pathFromSegments } from "@/lib/server/routes";

const PREFIX = "/api/v1/hospitals/{hospital_id}";
// Every (method, path) the backend's OpenAPI document offers, path params normalised to {id}.
function schemaRoutes(): Set<string> {
  const text = readFileSync(path.resolve(__dirname, "../lib/api/schema.d.ts"), "utf8");
  const out = new Set<string>();
  const blocks = text.split(/\n    "(?=\/)/).slice(1);
  for (const b of blocks) {
    const p = b.slice(0, b.indexOf('"'));
    for (const m of ["get", "put", "post", "delete"]) {
      if (new RegExp(`\\n        ${m}: operations`).test(b)) out.add(`${m.toUpperCase()} ${p}`);
    }
  }
  return out;
}
const norm = (p: string) => p.replace(PREFIX, "").replace(/\{(?!hospital_id)[a-z_]+\}/g, "{id}");

describe("staff route allowlist", () => {
  it("has exactly the 55 staff routes (24 + 23 + 8)", () => {
    expect(STAFF_ROUTES.length).toBe(55);
    expect(new Set(STAFF_ROUTES.map(([m, p]) => `${m} ${p}`)).size).toBe(55);
    expect(STAFF_ROUTES.filter(([, p]) => !p.startsWith("/whatsapp")).length).toBe(24);
    expect(STAFF_ROUTES.filter(([, p]) => p.startsWith("/whatsapp/handoff")).length).toBe(8);
    expect(STAFF_ROUTES.filter(([, p]) => p.startsWith("/whatsapp") && !p.startsWith("/whatsapp/handoff")).length).toBe(23);
  });
  it("every allowed route exists in the backend's OpenAPI document", () => {
    const backend = new Set([...schemaRoutes()].map((r) => { const [m, p] = r.split(" "); return `${m} ${norm(p)}`; }));
    for (const [m, p] of STAFF_ROUTES) expect(backend.has(`${m} ${p}`), `${m} ${p}`).toBe(true);
  });
  it("leaves out every development-only hospital route", () => {
    const allowed = new Set(STAFF_ROUTES.map(([m, p]) => `${m} ${p}`));
    const left = [...schemaRoutes()].filter((r) => r.includes(PREFIX)).map((r) => { const [m, p] = r.split(" "); return `${m} ${norm(p)}`; })
      .filter((r) => !allowed.has(r)).sort();
    expect(left).toEqual(["GET /availability", "GET /handoffs", "POST /receptionist/messages"]);
  });
  it("marks only the three switch-on routes", () => {
    expect(STAFF_ROUTES.filter(([, , o]) => o?.enables).map(([, p]) => p).sort()).toEqual([
      "/whatsapp/reminders/enable", "/whatsapp/reminders/english-fallback", "/whatsapp/sending/enable",
    ]);
  });
  it("matches ids only when they are UUIDs and the method is right", () => {
    const id = "4eba56b3-87e5-4a15-967b-b2628c2d66b4";
    expect(matchRoute("POST", `/appointments/${id}/approve`)?.template).toBe("/appointments/{id}/approve");
    expect(matchRoute("GET", `/appointments/${id}/approve`)).toBeNull();
    expect(matchRoute("POST", "/appointments/not-a-uuid/approve")).toBeNull();
    expect(matchRoute("GET", "/availability")).toBeNull();
    expect(matchRoute("POST", "/receptionist/messages")).toBeNull();
    expect(matchRoute("GET", "/handoffs")).toBeNull();
    expect(matchRoute("GET", "/whatsapp/handoffs")).not.toBeNull();
    expect(matchRoute("PATCH", "/booking-policies")).toBeNull();
  });
  it("refuses unsafe path segments", () => {
    expect(pathFromSegments(["appointments", "queue"])).toBe("/appointments/queue");
    expect(pathFromSegments([])).toBeNull();
    expect(pathFromSegments([".."])).toBeNull();
    expect(pathFromSegments(["."])).toBeNull();
    expect(pathFromSegments(["a/b"])).toBeNull();
    expect(pathFromSegments(["a%2F"])).toBeNull();
    expect(pathFromSegments(["x".repeat(65)])).toBeNull();
    expect(pathFromSegments(Array(9).fill("a"))).toBeNull();
  });
});
