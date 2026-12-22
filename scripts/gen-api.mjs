// Regenerates lib/api/schema.d.ts from the running MediCore backend's OpenAPI.
// Usage: MEDICORE_API_URL=http://127.0.0.1:8000 npm run gen:api
// The generated file is committed, so a build never needs the backend.
import { execFileSync } from "node:child_process";
const base = process.env.MEDICORE_API_URL ?? "http://127.0.0.1:8000";
execFileSync("npx", ["openapi-typescript", `${base}/openapi.json`, "-o", "lib/api/schema.d.ts"], { stdio: "inherit" });
