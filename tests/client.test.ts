import { describe, it, expect } from "vitest";
import { toBffUrl } from "@/lib/api/client";
import { errorKey, errorCode, unwrap, ApiError } from "@/lib/api/errors";

describe("browser API client", () => {
  it("rewrites backend paths to this server's proxy and drops the hospital id", () => {
    expect(toBffUrl("http://localhost:3000/api/v1/hospitals/session/appointments/queue"))
      .toBe("http://localhost:3000/api/bff/appointments/queue");
    expect(toBffUrl("http://localhost:3000/api/v1/hospitals/anything/patients?q=a"))
      .toBe("http://localhost:3000/api/bff/patients?q=a");
  });
  it("maps error codes and statuses to messages", () => {
    expect(errorCode({ detail: { code: "window_closed" } })).toBe("window_closed");
    expect(errorCode({ detail: "needs role supervisor" })).toBeNull();
    expect(errorKey(403, { detail: "needs role supervisor" })).toBe("forbidden");
    expect(errorKey(502, { detail: { code: "backend_unreachable" } })).toBe("backend_unreachable");
    expect(errorKey(403, { detail: { code: "switch_locked_by_frontend" } })).toBe("switch_locked_by_frontend");
    expect(errorKey(500, null)).toBe("generic");
  });
  it("unwrap returns data or throws ApiError", () => {
    expect(unwrap({ data: [1], response: new Response(null, { status: 200 }) })).toEqual([1]);
    expect(() => unwrap({ error: { detail: "x" }, response: new Response(null, { status: 404 }) })).toThrow(ApiError);
  });
});

describe("booking error mapping", () => {
  it("maps backend booking codes and validation errors", () => {
    expect(errorKey(409, { detail: { code: "slot_taken", message: "x" } })).toBe("slot_taken");
    expect(errorKey(409, { detail: { code: "invalid_transition", message: "x" } })).toBe("invalid_transition");
    expect(errorKey(422, { detail: [{ loc: ["body"], msg: "x" }] })).toBe("validation");
    expect(errorKey(409, { detail: { code: "something_new" } })).toBe("generic");
  });
});
