import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";

// Unmount rendered components between tests (only in jsdom test files).
afterEach(async () => {
  if (typeof document !== "undefined") (await import("@testing-library/react")).cleanup();
});
