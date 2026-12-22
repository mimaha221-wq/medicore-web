// Shared by the proxy (edge) and the server code. No secrets here.
export function secureCookies(): boolean {
  const v = process.env.MEDICORE_WEB_COOKIE_SECURE;
  if (v === "true") return true;
  if (v === "false") return false;
  return process.env.NODE_ENV === "production";
}
// "__Host-" makes the browser refuse the cookie unless it is Secure, path=/ and has no Domain.
export function sessionCookieName(): string {
  return secureCookies() ? "__Host-mc_session" : "mc_session";
}
export const LOCALE_COOKIE = "mc_locale";
