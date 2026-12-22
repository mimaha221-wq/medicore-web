import "server-only";

// All frontend server settings come from the environment. None reach the browser.
export function apiBaseUrl(): string {
  const url = process.env.MEDICORE_API_URL ?? "http://127.0.0.1:8000";
  return url.replace(/\/+$/, "");
}

export function sessionSecret(): string | null {
  const s = process.env.MEDICORE_WEB_SESSION_SECRET ?? "";
  return s.length >= 32 ? s : null;
}

// Development sign-in (paste a token from the backend's scripts/dev_token.py).
// Off unless explicitly switched on. The backend itself refuses its dev key
// outside development (medicore/core/auth.py:67-72).
export function devSignInEnabled(): boolean {
  return process.env.MEDICORE_WEB_DEV_SIGNIN === "true";
}

// Frontend-only safety lock: while false (default) the proxy refuses the
// routes that switch WhatsApp sending, reminders or the English fallback ON.
// Switching OFF is always allowed. The backend's own readiness checks stay.
export function enableSwitchesAllowed(): boolean {
  return process.env.MEDICORE_WEB_ALLOW_ENABLE_SWITCHES === "true";
}

// No backend route serves the hospital's name, so it is configured here.
export function hospitalDisplayName(): { en: string; ur: string } {
  return {
    en: process.env.MEDICORE_WEB_HOSPITAL_NAME_EN ?? "MediCore Demo Hospital",
    ur: process.env.MEDICORE_WEB_HOSPITAL_NAME_UR ?? "میڈی کور ڈیمو ہسپتال",
  };
}
