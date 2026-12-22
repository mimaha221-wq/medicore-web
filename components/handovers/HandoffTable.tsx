"use client";
import { useLocale, useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight, MessageCircle, Clock3 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { HandoffPriority, HandoffStatus, ReasonLabel, useLabels } from "./Chips";
import { pkDateTime, reference, type SortDir, type SortKey, type Ticket } from "@/lib/handovers/logic";
import { cn } from "@/lib/ui/cn";

type Props = {
  rows: Ticket[]; staffId: string; onOpen: (id: string) => void; onClaim: (id: string) => void; claiming: string | null;
  sort: { key: SortKey; dir: SortDir }; onSort: (k: SortKey) => void;
};

function Assigned({ t: row, staffId }: { t: Ticket; staffId: string }) {
  const t = useTranslations("handover");
  if (!row.claimed_by) return <span className="text-muted">{t("notClaimed")}</span>;
  return (
    <span className="inline-flex items-center gap-2" title={row.claimed_by}>
      <span className="hidden lg:grid size-7 shrink-0 place-items-center rounded-full bg-navy-900 text-[11px] font-bold uppercase text-white ltr-text">{row.claimed_by.slice(0, 2)}</span>
      <span className="ltr-text text-ink whitespace-nowrap">{row.claimed_by}</span>
      {row.claimed_by === staffId && <span className="rounded bg-ice px-1.5 text-[11px] font-semibold text-blue-600">{t("you")}</span>}
    </span>
  );
}

function ChatCell({ row }: { row: Ticket }) {
  const t = useTranslations("handover");
  const L = useLabels();
  return (
    <span className="flex flex-col leading-tight">
      <span className="flex items-center gap-1.5 text-ink"><MessageCircle className="size-3.5 text-[#0B6577]" aria-hidden />{L.channel(row.channel)} · {L.language(row.language)}</span>
      <span className={cn("text-[12px]", row.window_open ? "text-[#067647]" : "text-muted")}>{row.window_open ? t("windowOpen") : t("windowClosed")}</span>
    </span>
  );
}

function SortHeader({ k, label, sort, onSort, className }: { k: SortKey; label: string; sort: Props["sort"]; onSort: Props["onSort"]; className?: string }) {
  const t = useTranslations("handover.sort");
  const active = sort.key === k;
  const Icon = !active ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <th scope="col" className={cn("px-3 py-3 text-start", className)} aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" onClick={() => onSort(k)} title={t("by", { col: label })}
        className={cn("inline-flex items-center gap-1 uppercase tracking-[.4px] hover:text-navy-900", active && "text-navy-900")}>
        {label}<Icon className="size-3.5" aria-hidden />
      </button>
    </th>
  );
}

export function HandoffTable({ rows, staffId, onOpen, onClaim, claiming, sort, onSort }: Props) {
  const t = useTranslations("handover");
  const L = useLabels();
  const locale = useLocale();
  return (
    <>
      {/* Desktop / tablet */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-[14px]">
          <caption className="sr-only">{t("title")}</caption>
          <thead>
            <tr className="border-b border-line text-[12px] font-semibold text-muted">
              <th scope="col" className="px-4 lg:px-5 py-3 text-start uppercase tracking-[.4px]">{t("cols.ref")}</th>
              <th scope="col" className="px-3 py-3 text-start uppercase tracking-[.4px]">{t("cols.subject")}</th>
              <th scope="col" className="px-3 py-3 text-start uppercase tracking-[.4px] hidden xl:table-cell">{t("cols.patient")}</th>
              <th scope="col" className="px-3 py-3 text-start uppercase tracking-[.4px] hidden md:table-cell">{t("cols.assigned")}</th>
              <SortHeader k="priority" label={t("cols.priority")} sort={sort} onSort={onSort} />
              <SortHeader k="created" label={t("cols.created")} sort={sort} onSort={onSort} className="hidden lg:table-cell" />
              <SortHeader k="status" label={t("cols.status")} sort={sort} onSort={onSort} />
              <th scope="col" className="px-4 lg:px-5 py-3 text-end uppercase tracking-[.4px]">{t("cols.actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.ticket_id} className={cn("hover:bg-blue-50/70", r.priority === "urgent" && "bg-[#FFF7F6]")}>
                <td className="px-4 lg:px-5 py-3.5">
                  <span className="font-mono text-[13px] font-bold text-navy-900 ltr-text">#{reference(r.ticket_id)}</span>
                </td>
                <td className="px-3 py-3.5">
                  <span className="flex flex-col leading-tight">
                    <span className="font-semibold text-ink"><ReasonLabel reason={r.reason} /></span>
                    <span className="flex items-center gap-1 text-[12px] text-muted"><Clock3 className="size-3" aria-hidden />{t("waited", { time: L.waited(r.waiting_minutes) })}</span>
                  </span>
                </td>
                <td className="px-3 py-3.5 hidden xl:table-cell"><ChatCell row={r} /></td>
                <td className="px-3 py-3.5 hidden md:table-cell"><Assigned t={r} staffId={staffId} /></td>
                <td className="px-3 py-3.5"><HandoffPriority priority={r.priority} /></td>
                <td className="px-3 py-3.5 text-ink-2 whitespace-nowrap hidden lg:table-cell"><span className="ltr-text tabular">{pkDateTime(r.created_at, locale)}</span></td>
                <td className="px-3 py-3.5"><HandoffStatus status={r.status} /></td>
                <td className="px-4 lg:px-5 py-3.5">
                  <span className="flex justify-end gap-1.5">
                    {r.status === "open" && (
                      <Button size="sm" variant="secondary" loading={claiming === r.ticket_id} disabled={!!claiming} onClick={() => onClaim(r.ticket_id)}>{t("rowClaim")}</Button>
                    )}
                    <Button size="sm" variant="ghost" aria-label={t("rowOpenLabel", { ref: reference(r.ticket_id) })} onClick={() => onOpen(r.ticket_id)}
                      icon={<ChevronRight className="size-4 rtl:-scale-x-100" aria-hidden />}>{t("rowOpen")}</Button>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <ul className="md:hidden divide-y divide-line">
        {rows.map((r) => (
          <li key={r.ticket_id} className={cn("px-4 py-3.5", r.priority === "urgent" && "bg-[#FFF7F6]")}>
            <div className="flex items-start justify-between gap-2">
              <span className="flex flex-col gap-0.5">
                <span className="font-mono text-[12.5px] font-bold text-navy-900 ltr-text">#{reference(r.ticket_id)}</span>
                <span className="font-semibold text-ink"><ReasonLabel reason={r.reason} /></span>
              </span>
              <HandoffStatus status={r.status} />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[12.5px] text-ink-2">
              <HandoffPriority priority={r.priority} />
              <span>{L.language(r.language)}</span>
              <span className="text-muted">·</span>
              <span>{t("waited", { time: L.waited(r.waiting_minutes) })}</span>
            </div>
            <div className="mt-2 text-[13px]"><Assigned t={r} staffId={staffId} /></div>
            <div className="mt-3 flex gap-2">
              {r.status === "open" && (
                <Button size="sm" variant="secondary" className="flex-1" loading={claiming === r.ticket_id} disabled={!!claiming} onClick={() => onClaim(r.ticket_id)}>{t("rowClaim")}</Button>
              )}
              <Button size="sm" className="flex-1" aria-label={t("rowOpenLabel", { ref: reference(r.ticket_id) })} onClick={() => onOpen(r.ticket_id)}>{t("rowOpen")}</Button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
