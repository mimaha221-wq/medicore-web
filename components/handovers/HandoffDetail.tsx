"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Siren, ShieldCheck, Hand, UserCog, Undo2, CheckCircle2, Send, RefreshCw, Link2, CalendarDays, MessageSquareText, Bot, User, Headset, Info } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { TextArea } from "@/components/ui/Select";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Alert, ErrorState, Skeleton } from "@/components/ui/Feedback";
import { ApptStatus } from "@/components/appointments/Chips";
import { HandoffPriority, HandoffStatus, ReasonLabel, useLabels } from "./Chips";
import { ConsentActions } from "@/components/whatsapp/ContactPanel";
import { hkeys, useHandoffActions, useHandoffChat, useLinkedBookings, useLinkedContact } from "@/lib/handovers/api";
import { allowedActions, pkDate, pkDateTime, reference, replyProblem, TEXT_LIMIT, type Chat, type ChatMessage, type TicketResult } from "@/lib/handovers/logic";
import { timeLabel } from "@/lib/appointments/logic";
import { ApiError } from "@/lib/api/errors";
import { hasRole, type Role } from "@/lib/shared/roles";
import { cn } from "@/lib/ui/cn";

type Confirm = null | "takeover" | "release" | "close" | "reply" | "followUp";
type Notice = { tone: "info" | "warn" | "danger"; text: string; rules?: string[] } | null;

function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[140px_1fr] gap-3 py-2.5 text-[14px]">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-ink">{children}</dd>
    </div>
  );
}

function Section({ title, icon, children, action }: { title: ReactNode; icon: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="rounded-[14px] border border-line">
      <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
        <h3 className="flex items-center gap-2 text-[14px] font-bold text-navy-900"><span className="text-blue-600">{icon}</span>{title}</h3>
        {action}
      </header>
      <div className="px-4 py-3">{children}</div>
    </section>
  );
}

function Bubble({ m, locale }: { m: ChatMessage & { local?: string }; locale: string }) {
  const t = useTranslations("handover");
  const out = m.role === "assistant" || m.role === "staff";
  if (m.role === "system") {
    return <li className="mx-auto max-w-[90%] rounded-full bg-[#EEF1F5] px-3 py-1 text-center text-[12px] text-[#475467]" dir="auto">{m.text}</li>;
  }
  const Icon = m.role === "patient" ? User : m.role === "staff" ? Headset : Bot;
  return (
    <li className={cn("flex max-w-[86%] flex-col gap-1", out ? "ms-auto items-end" : "me-auto items-start")}>
      <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-muted">
        <Icon className="size-3.5" aria-hidden />
        {t(`chatRoles.${m.role === "patient" || m.role === "staff" || m.role === "assistant" ? m.role : "system"}`)}
        {m.role === "staff" && m.staff_id && <span className="ltr-text">· {m.staff_id}</span>}
      </span>
      <p dir="auto" className={cn("whitespace-pre-wrap break-words rounded-[14px] px-3.5 py-2.5 text-[14px] leading-relaxed",
        m.role === "patient" ? "rounded-ss-[4px] bg-white border border-line text-ink"
          : m.role === "staff" ? "rounded-se-[4px] bg-blue-600 text-white"
          : "rounded-se-[4px] bg-ice text-navy-900")}>{m.text}</p>
      <span className="text-[11px] text-muted ltr-text">{m.local ?? pkDateTime(m.created_at, locale)}</span>
    </li>
  );
}

export function HandoffDetail({ id, roles, staffId, onClose, initialNotice }: {
  id: string | null; roles: Role[]; staffId: string; onClose: () => void; initialNotice?: string | null;
}) {
  const t = useTranslations("handover");
  const te = useTranslations("errors");
  const locale = useLocale();
  const L = useLabels();
  const qc = useQueryClient();
  const chat = useHandoffChat(id);
  const act = useHandoffActions();
  const contact = useLinkedContact();
  const linkedPatient = contact.data?.find((c) => c.linked_patient_id)?.linked_patient_id ?? null;
  const bookings = useLinkedBookings(linkedPatient);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [text, setText] = useState("");
  const [notice, setNotice] = useState<Notice>(null);
  const [resolved, setResolved] = useState<TicketResult | null>(null);
  const [touched, setTouched] = useState(false);
  const sup = hasRole(roles, "supervisor");

  useEffect(() => {
    setConfirm(null); setText(""); setResolved(null); setTouched(false); contact.reset();
    setNotice(initialNotice ? { tone: "info", text: initialNotice } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const c = chat.data;
  // When a reply is added, bring it into view (the list is not re-read from the backend).
  const lastMsg = useRef<HTMLDivElement>(null);
  const count = useRef(0);
  useEffect(() => {
    const n = c?.messages.length ?? 0;
    if (count.current && n > count.current) lastMsg.current?.scrollIntoView({ block: "nearest" });
    count.current = n;
  }, [c?.messages.length]);
  const ticket = c?.ticket;
  const can = ticket ? allowedActions(ticket, roles, staffId) : null;
  const busy = Object.values(act).some((m) => m.isPending);
  const problem = replyProblem(text);

  function fail(e: unknown) {
    const err = e instanceof ApiError ? e : null;
    setNotice({ tone: err?.code === "staff_text_blocked" ? "warn" : "danger", text: te(err?.key ?? "generic"), rules: err?.info.rules });
  }

  async function run(kind: Exclude<Confirm, null>) {
    if (!ticket) return;
    setNotice(null);
    try {
      if (kind === "takeover") {
        await act.claim.mutateAsync({ id: ticket.ticket_id, force: true });
        setNotice({ tone: "info", text: t("done.takeover") });
      } else if (kind === "release" || kind === "close") {
        const r = await act[kind].mutateAsync(ticket.ticket_id);
        setResolved(r);
        setNotice({ tone: "info", text: t(`done.${kind}`) });
      } else {
        const r = kind === "reply"
          ? await act.reply.mutateAsync({ id: ticket.ticket_id, text })
          : await act.followUp.mutateAsync(ticket.ticket_id);
        if (kind === "reply") {
          // Show the stored reply without re-reading the chat (a re-read is audited).
          const sent = text.replace(/\r\n/g, "\n").trim();
          qc.setQueryData<Chat>(hkeys.chat(ticket.ticket_id), (old) => old && {
            ...old, messages: [...old.messages, { id: r.outbound_id, role: "staff", text: sent, language: null, created_at: new Date().toISOString(), staff_id: staffId, local: t("detail.justSent", { status: L.outbox(r.status) }) } as ChatMessage],
          });
          setText(""); setTouched(false);
        }
        setNotice(r.skip_reason
          ? { tone: "warn", text: t("done.skipped", { reason: te.has(r.skip_reason) ? te(r.skip_reason) : r.skip_reason }) }
          : { tone: "info", text: t(kind === "reply" ? "done.reply" : "done.followUp", { status: L.outbox(r.status) }) });
      }
    } catch (e) {
      fail(e);
    } finally {
      setConfirm(null);
    }
  }

  async function claim() {
    if (!ticket) return;
    setNotice(null);
    try {
      await act.claim.mutateAsync({ id: ticket.ticket_id });
      setNotice({ tone: "info", text: t("done.claim") });
    } catch (e) { fail(e); }
  }

  const status = resolved?.status ?? ticket?.status;
  const isResolved = status === "resolved";
  const ref = id ? reference(id) : "";

  // Results and refusals sit in the footer, next to the buttons, so they are always in view.
  const noticeEl = notice && (
    <Alert tone={notice.tone}>
      {notice.rules ? (
        <>
          <p className="font-bold">{t("blocked.title")}</p>
          <p className="mt-0.5 font-normal">{t("blocked.text")}</p>
          <span className="mt-1.5 flex flex-wrap gap-1">
            {notice.rules.map((r) => <span key={r} className="rounded-md bg-white/70 px-1.5 py-0.5 text-[12px] font-semibold">{t.has(`rules.${r}`) ? t(`rules.${r}`) : r}</span>)}
          </span>
        </>
      ) : notice.text}
    </Alert>
  );
  const actions = !ticket || !can || isResolved ? null : (
    <>
      {can.reply && (ticket.window_open ? (
        <div className="flex flex-col gap-2">
          <TextArea label={t("composer.label", { max: TEXT_LIMIT.toLocaleString("en-US") })} placeholder={t("composer.placeholder")} rows={2} maxLength={TEXT_LIMIT} value={text}
            dir="auto" hint={touched && problem ? te(problem) : t("composer.hint")}
            onChange={(e) => { setText(e.target.value); setTouched(true); }} />
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-[#FFF8EB] px-3 py-2.5 text-[13px] text-[#8A5300]">
          <span>{t("composer.windowClosed")}</span>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => setConfirm("followUp")}>{t("actions.followUp")}</Button>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        {can.claim && <Button loading={act.claim.isPending} disabled={busy} onClick={claim} icon={<Hand className="size-4" aria-hidden />}>{t("actions.claim")}</Button>}
        {can.takeover && <Button variant="secondary" disabled={busy} onClick={() => setConfirm("takeover")} icon={<UserCog className="size-4" aria-hidden />}>{t("actions.takeover")}</Button>}
        {can.release && <Button variant="secondary" disabled={busy} onClick={() => setConfirm("release")} icon={<Undo2 className="size-4 rtl:-scale-x-100" aria-hidden />}>{t("actions.release")}</Button>}
        {can.close && <Button variant="dangerGhost" disabled={busy} onClick={() => setConfirm("close")} icon={<CheckCircle2 className="size-4" aria-hidden />}>{t("actions.close")}</Button>}
        {can.reply && ticket.window_open && (
          <Button className="ms-auto" icon={<Send className="size-4 rtl:-scale-x-100" aria-hidden />} disabled={!!problem || busy} onClick={() => setConfirm("reply")}>{t("actions.send")}</Button>
        )}
      </div>
      {ticket.status === "claimed" && !can.mine && (
        <p className="text-[12.5px] text-muted">{t("actions.heldBy", { id: ticket.claimed_by ?? "" })} {!sup && t("actions.supervisorOnlyTakeover")}</p>
      )}
      {ticket.status === "open" && <p className="text-[12.5px] text-muted">{t("actions.claimToReply")}</p>}
    </>
  );
  const footer = noticeEl || actions ? <div className="flex flex-col gap-3">{noticeEl}{actions}</div> : null;

  const confirmCfg: Record<Exclude<Confirm, null>, { title: string; text: string; yes: string; danger?: boolean }> = {
    takeover: { title: t("actions.confirmTakeover"), text: t("actions.confirmTakeoverText", { id: ticket?.claimed_by ?? "" }), yes: t("actions.confirmTakeoverYes") },
    release: { title: t("actions.confirmRelease"), text: t("actions.confirmReleaseText"), yes: t("actions.confirmReleaseYes") },
    close: { title: t("actions.confirmClose"), text: t("actions.confirmCloseText"), yes: t("actions.confirmCloseYes"), danger: true },
    reply: { title: t("actions.confirmReply"), text: t("actions.confirmReplyText"), yes: t("actions.confirmReplyYes") },
    followUp: { title: t("actions.confirmFollowUp"), text: t("actions.confirmFollowUpText"), yes: t("actions.confirmFollowUpYes") },
  };

  return (
    <Sheet open={!!id} onClose={() => !busy && onClose()} title={<>{t("detail.title")} <bdi dir="ltr" className="ltr-text">#{ref}</bdi></>} closeLabel={t("detail.close")} footer={footer} wide
      subtitle={<span className="inline-flex items-center gap-1.5"><ShieldCheck className="size-3.5" aria-hidden />{t("detail.audited")}</span>}>
      {chat.isPending ? (
        <div className="flex flex-col gap-3" aria-busy="true"><Skeleton className="h-24" /><Skeleton className="h-40" /><Skeleton className="h-56" /></div>
      ) : chat.isError ? (
        <ErrorState title={te("title")} text={te(chat.error instanceof ApiError ? chat.error.key : "generic")} />
      ) : c && ticket ? (
        <div className="flex flex-col gap-4">

          <div className={cn("rounded-[14px] border p-4", ticket.priority === "urgent" ? "border-[#F6C9C4] bg-gradient-to-br from-[#FFF4F2] to-white" : "border-line bg-gradient-to-br from-[#F7FAFF] to-white")}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[13px] font-bold text-muted ltr-text">#{ref}</span>
              <span className="flex flex-wrap gap-1.5"><HandoffPriority priority={ticket.priority} /><HandoffStatus status={status ?? ticket.status} /></span>
            </div>
            <p className="mt-2 text-[20px] font-extrabold text-navy-900"><ReasonLabel reason={ticket.reason} /></p>
            <p className="mt-0.5 text-[13.5px] text-ink-2">
              {L.channel(ticket.channel)} · {L.language(ticket.language)} · {t("waited", { time: L.waited(ticket.waiting_minutes) })}
            </p>
          </div>

          {(ticket.reason === "emergency" || ticket.priority === "urgent") && !isResolved && (
            <div role="note" className="flex items-start gap-2.5 rounded-[12px] border border-[#F6C9C4] bg-[#FDECEA] px-3.5 py-3 text-[13.5px] text-[#B42318]">
              <Siren className="mt-0.5 size-4 shrink-0" aria-hidden />
              <div><p className="font-bold">{t("emergency.title")}</p><p className="font-medium">{t("emergency.text")}</p></div>
            </div>
          )}
          {isResolved && <Alert tone="info">{t("actions.resolvedNote")}</Alert>}

          <Section title={t("detail.history")} icon={<MessageSquareText className="size-4" aria-hidden />}
            action={<Button size="sm" variant="ghost" icon={<RefreshCw className={cn("size-3.5", chat.isFetching && "animate-spin")} aria-hidden />} disabled={chat.isFetching || busy} onClick={() => chat.refetch()}>{t("detail.reload")}</Button>}>
            <p className="mb-3 text-[12px] text-muted">{t("detail.historyNote")}</p>
            {c.messages.length === 0 ? <p className="text-[13.5px] text-muted">{t("detail.noMessages")}</p> : (
              <ol className="flex flex-col gap-3 rounded-[12px] bg-page p-3" aria-label={t("detail.history")}>
                {c.messages.map((m) => <Bubble key={m.id} m={m} locale={locale} />)}
              </ol>
            )}
            <div ref={lastMsg} aria-hidden />
          </Section>

          <Section title={t("detail.info")} icon={<Info className="size-4" aria-hidden />}>
            <dl className="divide-y divide-line">
              <Row label={t("detail.subject")}><ReasonLabel reason={ticket.reason} /></Row>
              <Row label={t("detail.description")}><span className="text-muted">{t("detail.descriptionNA")}</span></Row>
              <Row label={t("detail.status")}><HandoffStatus status={status ?? ticket.status} /></Row>
              <Row label={t("detail.priority")}><HandoffPriority priority={ticket.priority} /></Row>
              <Row label={t("detail.assigned")}>
                {(resolved ? resolved.claimed_by : ticket.claimed_by)
                  ? <span className="ltr-text">{resolved ? resolved.claimed_by : ticket.claimed_by}{(resolved ? resolved.claimed_by : ticket.claimed_by) === staffId && ` (${t("you")})`}</span>
                  : <span className="text-muted">{t("notClaimed")}</span>}
              </Row>
              <Row label={t("detail.created")}><span className="ltr-text">{pkDateTime(ticket.created_at, locale)}</span></Row>
              {ticket.claimed_at && <Row label={t("detail.claimedAt")}><span className="ltr-text">{pkDateTime(ticket.claimed_at, locale)}</span></Row>}
              {resolved?.resolved_at && <Row label={t("detail.resolvedAt")}><span className="ltr-text">{pkDateTime(resolved.resolved_at, locale)}</span></Row>}
              {resolved?.resolution && <Row label={t("detail.resolution")}>{t.has(`resolutions.${resolved.resolution}`) ? t(`resolutions.${resolved.resolution}`) : resolved.resolution}{resolved.resolved_by && <span className="ltr-text text-muted"> · {resolved.resolved_by}</span>}</Row>}
              <Row label={t("detail.waiting")}>{L.waited(ticket.waiting_minutes)}</Row>
              <Row label={t("detail.window")}>
                {ticket.window_open
                  ? <span className="text-[#067647]">{ticket.window_ends_at ? t("windowOpenUntil", { time: pkDateTime(ticket.window_ends_at, locale) }) : t("windowOpen")}</span>
                  : <span className="text-muted">{t("windowClosed")}</span>}
              </Row>
              <Row label={t("detail.timeoutQueued")}>{ticket.timeout_message_queued ? t("detail.timeoutYes") : t("detail.timeoutNo")}</Row>
            </dl>
          </Section>

          <Section title={t("detail.patient")} icon={<Link2 className="size-4" aria-hidden />}>
            {!sup ? (
              <p className="text-[13.5px] text-muted">{t("detail.patientSupervisorOnly")}</p>
            ) : !contact.data ? (
              <div className="flex flex-col items-start gap-2">
                <p className="text-[13px] text-muted">{t("detail.patientCheckNote")}</p>
                {contact.isError && <Alert tone="danger">{te(contact.error instanceof ApiError ? contact.error.key : "generic")}</Alert>}
                <Button size="sm" variant="secondary" loading={contact.isPending} onClick={() => contact.mutate(ticket.conversation_id)}>{t("detail.patientCheck")}</Button>
              </div>
            ) : (
              <div className="flex flex-col gap-2 text-[13.5px]">
                {linkedPatient ? <p className="font-semibold text-[#067647]">{t("detail.patientLinked")}</p> : <p className="text-ink-2">{t("detail.patientNotLinked")}</p>}
                <span className="flex flex-wrap gap-1.5">
                  {contact.data.some((x) => x.opted_out) && <span className="rounded-md bg-[#FDECEA] px-1.5 py-0.5 text-[12px] font-semibold text-[#B42318]">{t("detail.patientOptedOut")}</span>}
                  {contact.data.some((x) => x.reminders_opted_in) && <span className="rounded-md bg-[#E3F5EC] px-1.5 py-0.5 text-[12px] font-semibold text-[#067647]">{t("detail.patientRemindersOn")}</span>}
                </span>
                {/* F3: link the contact and record desk consent (supervisor and admin; each step confirmed). */}
                <ConsentActions contacts={contact.data} onChanged={() => contact.mutate(ticket.conversation_id)} onResult={(b) => setNotice(b)} />
                {linkedPatient && (
                  <div className="mt-1">
                    <p className="mb-1.5 text-[13px] font-semibold text-navy-900">{t("detail.bookings")}</p>
                    {bookings.isPending ? <Skeleton className="h-10" />
                      : bookings.isError ? <Alert tone="danger">{te(bookings.error instanceof ApiError ? bookings.error.key : "generic")}</Alert>
                      : !bookings.data?.length ? <p className="text-muted">{t("detail.noBookings")}</p>
                      : (
                        <ul className="divide-y divide-line rounded-[10px] border border-line">
                          {bookings.data.slice(0, 5).map((b) => (
                            <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                              <span className="flex flex-col leading-tight">
                                <span className="font-semibold text-ink ltr-text">{b.patient?.name_masked ?? ""} {b.patient?.mr_number && <span className="text-muted">· {b.patient.mr_number}</span>}</span>
                                <span className="text-[12px] text-muted"><span className="ltr-text">{pkDate(b.slot_date)} · {timeLabel(b.slot_start, locale)}</span> · <span className="ltr-text">{b.doctor}</span></span>
                              </span>
                              <ApptStatus status={b.status} />
                            </li>
                          ))}
                        </ul>
                      )}
                  </div>
                )}
              </div>
            )}
          </Section>

          <Section title={t("detail.appointment")} icon={<CalendarDays className="size-4" aria-hidden />}>
            <p className="text-[13.5px] text-muted">{t("detail.appointmentNA")}</p>
          </Section>

        </div>
      ) : null}

      {confirm && (
        <ConfirmDialog open title={confirmCfg[confirm].title} confirmLabel={confirmCfg[confirm].yes} cancelLabel={t("actions.cancel")}
          danger={confirmCfg[confirm].danger} loading={busy} onCancel={() => setConfirm(null)} onConfirm={() => run(confirm)}>
          <p>{confirmCfg[confirm].text}</p>
          {confirm === "reply" && (
            <>
              <p dir="auto" className="mt-3 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-[10px] bg-page px-3 py-2 text-ink">{text.trim()}</p>
              <p className="mt-1.5 text-[12px] text-muted ltr-text tabular">{t("composer.count", { n: text.replace(/\r\n/g, "\n").trim().length, max: TEXT_LIMIT.toLocaleString("en-US") })}</p>
            </>
          )}
        </ConfirmDialog>
      )}
    </Sheet>
  );
}
