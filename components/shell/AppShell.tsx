"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Search, Menu, X, LogOut, MoreHorizontal, Languages } from "lucide-react";
import { LogoMark } from "@/components/brand/Logo";
import { NAV, BOTTOM_TABS, type NavItem } from "@/lib/ui/nav";
import { NAV_ICON } from "./icons";
import { SafetyStatus } from "./SafetyStatus";
import { OfflineBanner } from "./OfflineBanner";
import { hasRole, topRole, type Role } from "@/lib/shared/roles";
import { LOCALE_COOKIE } from "@/lib/shared/cookies";
import { CSRF_HEADER } from "@/lib/api/client";
import { formatLongDate } from "@/lib/ui/format";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/ui/cn";

type Props = { staffId: string; roles: Role[]; hospitalName: string; children: ReactNode };

function useActive() {
  const pathname = usePathname();
  const rest = "/" + pathname.split("/").slice(2).join("/");
  return (item: NavItem) => rest === item.href || rest.startsWith(item.href + "/");
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const t = useTranslations("nav");
  const locale = useLocale();
  const isActive = useActive();
  const groups = ["frontDesk", "messaging", "oversight"] as const;
  return (
    <nav aria-label={t("mainLabel")} className="flex flex-col gap-5">
      {groups.map((g) => (
        <div key={g}>
          <p className="px-3 mb-1.5 text-[11px] font-bold uppercase tracking-[1px] text-white/45">{t(g)}</p>
          <ul className="flex flex-col gap-0.5">
            {NAV.filter((i) => i.group === g).map((item) => {
              const Icon = NAV_ICON[item.key];
              const active = isActive(item);
              return (
                <li key={item.key}>
                  <Link
                    href={`/${locale}${item.href}`}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex items-center gap-3 rounded-[10px] px-3 h-11 text-[14px] font-medium transition-colors",
                      active ? "bg-white/[.12] text-white" : "text-white/70 hover:bg-white/[.06] hover:text-white",
                    )}
                  >
                    {active && <span className="absolute inset-y-2 start-0 w-1 rounded-full bg-sky-400" aria-hidden />}
                    <Icon className="size-[18px] shrink-0" strokeWidth={1.8} aria-hidden />
                    {t(item.key)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function SidebarBody({ roles, onNavigate }: { roles: Role[]; onNavigate?: () => void }) {
  const t = useTranslations("app");
  return (
    <div className="flex h-full flex-col gap-6 px-3 py-5">
      <div className="flex items-center gap-3 px-2">
        <LogoMark />
        <div className="leading-tight">
          <p className="ltr-text text-[16px] font-extrabold text-white tracking-[-0.3px]">MediCore AI</p>
          <p className="text-[12px] text-white/55">{t("tagline")}</p>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto -mx-1 px-1"><NavList onNavigate={onNavigate} /></div>
      {onNavigate && <div className="px-2 sm:hidden"><LanguageSwitch className="flex" /></div>}
      <SafetyStatus canRead={hasRole(roles, "supervisor")} />
    </div>
  );
}

function LanguageSwitch({ className = "hidden sm:flex" }: { className?: string }) {
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const t = useTranslations("topbar");
  const other: Locale = locale === "en" ? "ur" : "en";
  const href = `/${other}/${pathname.split("/").slice(2).join("/")}`;
  return (
    <div role="group" aria-label={t("language")} className={cn(className, "items-center rounded-[10px] border border-line bg-white p-1 text-[13px] font-semibold w-fit")}>
      <Languages className="size-4 mx-1.5 text-muted" aria-hidden />
      {(["en", "ur"] as const).map((l) => (
        <a
          key={l}
          href={l === locale ? undefined : href}
          lang={l}
          aria-current={l === locale ? "true" : undefined}
          onClick={() => { document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`; }}
          className={cn("rounded-[8px] px-2.5 py-1.5", l === locale ? "bg-navy-900 text-white" : "text-ink-2 hover:bg-ice")}
        >
          {l === "en" ? "EN" : "اردو"}
        </a>
      ))}
    </div>
  );
}

function SignOutButton({ compact }: { compact?: boolean }) {
  const t = useTranslations("topbar");
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  async function signOut() {
    setBusy(true);
    await fetch("/api/session", { method: "DELETE", headers: { [CSRF_HEADER]: "1" } }).catch(() => null);
    window.location.assign(`/${locale}/sign-in`);
  }
  return (
    <button type="button" onClick={signOut} disabled={busy} aria-label={t("signOut")} title={t("signOut")}
      className="inline-flex h-11 items-center gap-2 rounded-[10px] px-3 text-[13px] font-semibold text-ink-2 hover:bg-ice hover:text-blue-600">
      <LogOut className="size-4 rtl:-scale-x-100" aria-hidden />{!compact && <span className="hidden md:inline">{t("signOut")}</span>}
    </button>
  );
}

export function AppShell({ staffId, roles, hospitalName, children }: Props) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const router = useRouter();
  const pathname = usePathname();
  const isActive = useActive();
  const [open, setOpen] = useState(false);
  const [today, setToday] = useState<string>("");
  useEffect(() => setToday(formatLongDate(new Date(), locale)), [locale]);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function onSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get("q") ?? "").trim().slice(0, 100);
    router.push(`/${locale}/patients${q ? `?q=${encodeURIComponent(q)}` : ""}`);
  }
  const role = topRole(roles);

  return (
    <div className="min-h-dvh lg:ps-[264px]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:start-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2">{t("app.skipToContent")}</a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-[264px] bg-gradient-to-b from-navy-900 to-navy-800 lg:block">
        <SidebarBody roles={roles} />
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label={t("nav.openMenu")}>
          <button type="button" aria-label={t("nav.closeMenu")} className="absolute inset-0 bg-navy-900/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 start-0 w-[280px] max-w-[85vw] bg-gradient-to-b from-navy-900 to-navy-800 shadow-pop">
            <button type="button" onClick={() => setOpen(false)} aria-label={t("nav.closeMenu")}
              className="absolute top-4 end-3 grid size-10 place-items-center rounded-lg text-white/70 hover:bg-white/10"><X className="size-5" /></button>
            <SidebarBody roles={roles} onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      {/* Top bar */}
      <header className="sticky top-0 z-20 border-b border-line bg-white/90 backdrop-blur">
        <div className="flex h-16 items-center gap-2 px-3 sm:px-6">
          <button type="button" onClick={() => setOpen(true)} aria-label={t("nav.openMenu")}
            className="grid size-11 place-items-center rounded-[10px] text-ink-2 hover:bg-ice lg:hidden"><Menu className="size-5" /></button>
          <form role="search" onSubmit={onSearch} className="relative flex-1 max-w-xl">
            <label htmlFor="global-search" className="sr-only">{t("topbar.searchLabel")}</label>
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <input id="global-search" name="q" type="search" maxLength={100} autoComplete="off"
              placeholder={t("topbar.searchPlaceholder")}
              className="h-11 w-full rounded-[12px] border border-transparent bg-page ps-10 pe-3 text-[14px] placeholder:text-[#8A96AB] focus:bg-white focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-100" />
          </form>
          <span className="hidden xl:block ms-auto text-[13px] font-medium text-muted whitespace-nowrap" suppressHydrationWarning>{today}</span>
          <div className="ms-auto xl:ms-2 flex items-center gap-1 sm:gap-2">
            <LanguageSwitch />
            <div className="hidden sm:flex items-center gap-2.5 rounded-[12px] border border-line ps-1.5 pe-3 py-1.5">
              <span className="grid size-8 place-items-center rounded-full bg-navy-900 text-[12px] font-bold text-white ltr-text uppercase">{staffId.slice(0, 2)}</span>
              <span className="leading-tight">
                <span className="block text-[13px] font-bold text-navy-900 ltr-text max-w-[140px] truncate" title={staffId}>{staffId}</span>
                <span className="block text-[11.5px] text-muted">{t(`roles.${role}`)} · {hospitalName}</span>
              </span>
            </div>
            <SignOutButton />
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-[1440px] px-3 pb-28 pt-6 sm:px-6 lg:pb-10"><OfflineBanner />{children}</main>

      {/* Mobile bottom tabs */}
      <nav aria-label={t("nav.quickLabel")} className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white lg:hidden pb-[env(safe-area-inset-bottom)]">
        <ul className="grid grid-cols-5">
          {BOTTOM_TABS.map((key) => {
            const item = NAV.find((n) => n.key === key)!;
            const Icon = NAV_ICON[key];
            const active = isActive(item);
            return (
              <li key={key}>
                <Link href={`/${locale}${item.href}`} aria-current={active ? "page" : undefined}
                  className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold", active ? "text-blue-600" : "text-muted")}>
                  <Icon className="size-5" strokeWidth={1.8} aria-hidden /><span className="truncate max-w-full px-1">{t(`tabs.${key}`)}</span>
                </Link>
              </li>
            );
          })}
          <li>
            <button type="button" onClick={() => setOpen(true)} className="flex h-16 w-full flex-col items-center justify-center gap-1 text-[11px] font-semibold text-muted">
              <MoreHorizontal className="size-5" aria-hidden />{t("nav.more")}
            </button>
          </li>
        </ul>
      </nav>
    </div>
  );
}
