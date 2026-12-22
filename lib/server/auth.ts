import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "@/lib/shared/cookies";
import { currentSession, type Session } from "./session";

// Every signed-in page calls this. The proxy only checks that a cookie exists;
// this decrypts it and checks expiry. The backend still checks the token on every call.
export async function requireSession(locale: string): Promise<Session> {
  const s = await currentSession();
  if (!s) {
    // A cookie that is there but cannot be read (expired, damaged, or sealed with an old secret)
    // means the session ended: say so on the sign-in page. No cookie = never signed in.
    const had = (await cookies()).has(sessionCookieName());
    redirect(had ? `/${locale}/sign-in?expired=1` : `/${locale}/sign-in`);
  }
  if (s.expiresAt * 1000 <= Date.now()) redirect(`/${locale}/sign-in?expired=1`);
  return s;
}
