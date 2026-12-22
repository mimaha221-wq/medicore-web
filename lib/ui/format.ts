import { TIME_ZONE, type Locale } from "@/i18n/routing";

// Western digits in both languages (design decision); times in Pakistan time.
export function intlLocale(locale: Locale): string {
  return locale === "ur" ? "ur-PK-u-nu-latn" : "en-GB";
}
export function formatLongDate(d: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { timeZone: TIME_ZONE, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(d);
}
export function pktHour(d: Date): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", hourCycle: "h23" }).format(d));
}
export function greetingKey(d: Date): "morning" | "afternoon" | "evening" {
  const h = pktHour(d);
  return h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
}
