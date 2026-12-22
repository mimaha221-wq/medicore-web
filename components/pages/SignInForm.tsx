"use client";
import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Feedback";
import { CSRF_HEADER } from "@/lib/api/client";
import { errorKey } from "@/lib/api/errors";

export function SignInForm({ locale }: { locale: string }) {
  const t = useTranslations("signIn");
  const te = useTranslations("errors");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setError(null);
    const token = String(new FormData(e.currentTarget).get("token") ?? "").trim();
    try {
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json", [CSRF_HEADER]: "1" },
        body: JSON.stringify({ token }),
      });
      if (res.ok) { window.location.assign(`/${locale}/dashboard`); return; }
      setError(errorKey(res.status, await res.json().catch(() => null)));
    } catch {
      setError("backend_unreachable");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <Alert tone="info">{t("devNotice")}</Alert>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="token" className="text-[13px] font-semibold text-navy-900">{t("tokenLabel")}</label>
        <textarea id="token" name="token" required rows={4} spellCheck={false} autoComplete="off" dir="ltr"
          placeholder={t("tokenPlaceholder")} aria-invalid={error ? true : undefined} aria-describedby={error ? "token-err" : undefined}
          className="w-full rounded-[10px] border border-line bg-white px-3 py-2.5 font-mono text-[12.5px] text-ink break-all focus:outline-none focus:ring-4 focus:ring-blue-100 focus:border-blue-600" />
      </div>
      {error && <p id="token-err" role="alert" className="text-[13px] font-medium text-[#B42318]">{te(error)}</p>}
      <Button type="submit" loading={busy} icon={<KeyRound className="size-4" aria-hidden />} className="w-full">
        {busy ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
