import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LOCALE, isLocale } from "@/i18n/routing";
import { LOCALE_COOKIE, sessionCookieName } from "@/lib/shared/cookies";

// Runs before every page request (Next 16 "proxy", formerly middleware):
//  - every page lives under /en or /ur
//  - pages other than sign-in need a session cookie (the page itself then
//    decrypts and checks it; this is only a fast redirect)
//  - a strict Content-Security-Policy with a fresh nonce
export function buildCsp(nonce: string, dev: boolean): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${dev ? " ws: wss:" : ""}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
}

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const first = pathname.split("/")[1];

  if (!isLocale(first)) {
    const preferred = req.cookies.get(LOCALE_COOKIE)?.value;
    const locale = isLocale(preferred) ? preferred : DEFAULT_LOCALE;
    const url = req.nextUrl.clone();
    url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
    url.search = search;
    return NextResponse.redirect(url);
  }

  const rest = pathname.slice(first.length + 1) || "/";
  const signedIn = !!req.cookies.get(sessionCookieName())?.value;
  if (rest === "/") {
    const url = req.nextUrl.clone();
    url.pathname = `/${first}/${signedIn ? "dashboard" : "sign-in"}`;
    url.search = "";
    return NextResponse.redirect(url);
  }
  if (!signedIn && rest !== "/sign-in" && rest !== "/demo") {
    const url = req.nextUrl.clone();
    url.pathname = `/${first}/sign-in`;
    url.search = "";
    return NextResponse.redirect(url);
  }

  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce, process.env.NODE_ENV !== "production");
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);
  headers.set("X-NEXT-INTL-LOCALE", first);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("Content-Security-Policy", csp);
  return res;
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|icon.svg|robots.txt|.*\\.(?:svg|png|jpg|webp|woff2?)$).*)"],
};
