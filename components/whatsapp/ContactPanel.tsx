"use client";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link2, UserCheck, UserX } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { Select } from "@/components/ui/Select";
import { Alert } from "@/components/ui/Feedback";
import { PatientSearch } from "@/components/appointments/PatientSearch";
import type { PatientItem } from "@/lib/appointments/logic";
import { pkDateTime } from "@/lib/handovers/logic";
import { contactActions, LANGS, shortId, type Contact, type Lang } from "@/lib/whatsapp/logic";
import { useContact, useWhatsAppActions } from "@/lib/whatsapp/api";
import { hasRole, type Role } from "@/lib/shared/roles";
import { Code, Tag, useWaLabels } from "./Chips";
import { BannerView, CheckedConfirm, useErrorText, type Banner } from "./Shared";

/** Opened from a "Not sent" or "Skipped" row (supervisor and admin). */
export function ContactSheet({ conversationId, roles, onClose }: { conversationId: string | null; roles: Role[]; onClose: () => void }) {
  const t = useTranslations("whatsapp");
  const tc = useTranslations("common");
  return (
    <Sheet open={!!conversationId} onClose={onClose} title={t("contact.title")} closeLabel={tc("close")}
      subtitle={conversationId ? <>{t("unsent.chat")} <Code title={conversationId}>#{shortId(conversationId)}</Code></> : undefined}>
      {conversationId && <ContactPanel key={conversationId} conversationId={conversationId} roles={roles} />}
    </Sheet>
  );
}

/** The contact read runs only after the button is pressed (it creates consent preference rows). */
export function ContactPanel({ conversationId, roles }: { conversationId: string; roles: Role[] }) {
  const t = useTranslations("whatsapp");
  const err = useErrorText();
  const contact = useContact();
  const [banner, setBanner] = useState<Banner>(null);
  const [data, setData] = useState<Contact[] | null>(null);
  const load = () => contact.mutate(conversationId, { onSuccess: setData });
  if (!hasRole(roles, "supervisor")) return <p className="text-[13.5px] text-muted">{t("contact.supervisorOnly")}</p>;
  if (!data) {
    return (
      <div className="flex flex-col items-start gap-2">
        <p className="text-[13px] text-muted">{t("contact.showNote")}</p>
        {contact.isError && <Alert tone="danger">{err(contact.error)}</Alert>}
        <Button size="sm" variant="secondary" loading={contact.isPending} onClick={load}>{t("contact.show")}</Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <BannerView banner={banner} />
      <ContactDetails contacts={data} reload={load} reloading={contact.isPending} onResult={setBanner} />
    </div>
  );
}

function ContactDetails({ contacts, reload, reloading, onResult }: { contacts: Contact[]; reload: () => void; reloading: boolean; onResult: (b: Banner) => void }) {
  const t = useTranslations("whatsapp");
  const locale = useLocale();
  const L = useWaLabels();
  if (!contacts.length) return <p className="text-[13.5px] text-muted">{t("contact.none")}</p>;
  return (
    <div className="flex flex-col gap-3" aria-busy={reloading || undefined}>
      {contacts.map((c) => (
        <div key={c.preference_id} className="rounded-[12px] border border-line p-3.5 text-[13.5px]" data-contact={c.preference_id}>
          <p className="font-semibold text-navy-900">{L.contactType(c.contact_type)}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {c.linked_patient_id ? <Tag tone="green">{t("contact.linked")}</Tag> : <Tag tone="grey">{t("contact.notLinked")}</Tag>}
            {c.reminders_opted_in && <Tag tone="blue">{t("contact.remindersIn")}</Tag>}
            {c.opted_out && <Tag tone="red">{t("contact.optedOut")}</Tag>}
          </div>
          {c.last_event_at && <p className="mt-1.5 text-[12.5px] text-muted">{t("contact.lastEvent")}: <span className="ltr-text">{pkDateTime(c.last_event_at, locale)}</span></p>}
        </div>
      ))}
      <ConsentActions contacts={contacts} onChanged={reload} onResult={onResult} />
    </div>
  );
}

/**
 * Link a contact to a patient, and record desk consent (supervisor and admin).
 * Used in the handover detail (F2) and in the contact sheet. Each step has a
 * confirmation with a required "in person" box; both are recorded for good.
 */
export function ConsentActions({ contacts, onChanged, onResult }: {
  contacts: Contact[]; onChanged: () => void;
  /** Where to show the outcome when this panel is re-mounted by the reload (the handover detail's footer). */
  onResult?: (b: Banner) => void;
}) {
  const t = useTranslations("whatsapp");
  const L = useWaLabels();
  const err = useErrorText();
  const tc = useTranslations("common");
  const act = useWhatsAppActions();
  const [linking, setLinking] = useState<Contact | null>(null);
  const [patient, setPatient] = useState<PatientItem | null>(null);
  const [desk, setDesk] = useState<{ c: Contact; action: "opt_in" | "opt_out" } | null>(null);
  const [lang, setLang] = useState<Lang>("en");
  const [local, setLocal] = useState<Banner>(null);
  const setBanner = (b: Banner) => (onResult ? onResult(b) : setLocal(b));

  async function link() {
    if (!linking || !patient) return;
    try {
      const r = await act.link.mutateAsync({ preference_id: linking.preference_id, patient_id: patient.id });
      const k = `contact.linkResults.${r.result ?? "linked"}`;
      setBanner({ tone: "info", text: t.has(k) ? t(k) : t("contact.linkDone") });
      onChanged();
    } catch (e) { setBanner({ tone: "danger", text: err(e) }); }
    setLinking(null); setPatient(null);
  }
  async function record() {
    if (!desk?.c.linked_patient_id) return;
    try {
      await act.desk.mutateAsync({ preference_id: desk.c.preference_id, patient_id: desk.c.linked_patient_id, action: desk.action,
        template_language: desk.action === "opt_in" ? lang : null });
      setBanner({ tone: "info", text: t("contact.deskDone") });
      onChanged();
    } catch (e) { setBanner({ tone: "danger", text: err(e) }); }
    setDesk(null);
  }

  return (
    <div className="flex flex-col gap-2.5">
      {!onResult && <BannerView banner={local} />}
      <p className="text-[12.5px] text-muted">{t("contact.irreversible")}</p>
      {contacts.map((c) => {
        const acts = contactActions(c);
        if (!acts.length) return null;
        return (
          <div key={c.preference_id} className="flex flex-wrap items-center gap-2">
            <span className="text-[12.5px] font-semibold text-ink-2">{L.contactType(c.contact_type)}:</span>
            {acts.includes("link") && <Button size="sm" variant="secondary" icon={<Link2 className="size-3.5" aria-hidden />} onClick={() => { setPatient(null); setLinking(c); }}>{t("contact.link")}</Button>}
            {acts.includes("opt_in") && <Button size="sm" variant="secondary" icon={<UserCheck className="size-3.5" aria-hidden />} onClick={() => setDesk({ c, action: "opt_in" })}>{t("contact.optIn")}</Button>}
            {acts.includes("opt_out") && <Button size="sm" variant="dangerGhost" icon={<UserX className="size-3.5" aria-hidden />} onClick={() => setDesk({ c, action: "opt_out" })}>{t("contact.optOut")}</Button>}
          </div>
        );
      })}

      {linking && !patient && (
        <div className="rounded-[12px] border border-blue-100 bg-ice/50 p-3.5" data-testid="link-search">
          <p className="mb-2 text-[13px] font-semibold text-navy-900">{t("contact.linkFind")}</p>
          <PatientSearch pickLabel={t("contact.pick")} onPick={setPatient} />
          <Button className="mt-2" size="sm" variant="ghost" onClick={() => setLinking(null)}>{tc("cancel")}</Button>
        </div>
      )}

      <CheckedConfirm open={!!linking && !!patient} title={t("contact.linkTitle")} confirmLabel={t("contact.linkConfirm")}
        box={t("contact.deskBox")} needed={t("contact.deskNeeded")} loading={act.link.isPending} warning={t("cannotUndo")}
        onCancel={() => { setPatient(null); }} onConfirm={link}>
        {patient && <p>{t("contact.linkText", { name: patient.name_masked, mr: patient.mr_number ? ` (${patient.mr_number})` : "" })}</p>}
      </CheckedConfirm>

      <CheckedConfirm open={!!desk} title={desk?.action === "opt_out" ? t("contact.deskTitleOut") : t("contact.deskTitleIn")}
        confirmLabel={t("contact.deskConfirm")} box={t("contact.deskBox")} needed={t("contact.deskNeeded")}
        loading={act.desk.isPending} danger={desk?.action === "opt_out"} warning={t("cannotUndo")}
        onCancel={() => setDesk(null)} onConfirm={record}>
        <p>{t("contact.deskText")}</p>
        <p className="mt-1 text-[12.5px] font-semibold text-[#8A5300]">{t("draft")}</p>
        {desk?.action === "opt_in" && (
          <Select className="mt-3" label={t("contact.templateLang")} value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
            {LANGS.map((l) => <option key={l} value={l}>{L.lang(l)}</option>)}
          </Select>
        )}
      </CheckedConfirm>
    </div>
  );
}
