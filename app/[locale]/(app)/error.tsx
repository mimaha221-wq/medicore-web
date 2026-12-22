"use client";
import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("errors");
  // The error's details are not shown: they may hold server information.
  return (
    <Card><ErrorState title={t("title")} text={t("generic")} action={<Button variant="secondary" size="sm" onClick={reset}>{t("retry")}</Button>} /></Card>
  );
}
