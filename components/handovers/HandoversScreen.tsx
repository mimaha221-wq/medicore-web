"use client";
import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { RefreshCw, Search, X, Inbox, Hourglass, Headset, CheckCircle2, Bot, CircleSlash, SlidersHorizontal, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, PageHeader } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { Alert, EmptyState, ErrorState, Skeleton } from "@/components/ui/Feedback";
import { HandoffTable } from "./HandoffTable";
import { HandoffDetail } from "./HandoffDetail";
import { SettingsCard } from "./SettingsCard";
import { useLabels } from "./Chips";
import { useHandoffActions, useHandoffQueue } from "@/lib/handovers/api";
import {
  applyFilters, createdDates, isFiltered, pkDate, knownStaff, NO_FILTERS, paginate, PAGE_SIZE, PRIORITIES, QUEUE_STATUSES, REASONS, reference, sortTickets, summary,
  type Filters, type SortDir, type SortKey,
} from "@/lib/handovers/logic";
import { timeLabel } from "@/lib/appointments/logic";
import { ApiError } from "@/lib/api/errors";
import type { Role } from "@/lib/shared/roles";
import { cn } from "@/lib/ui/cn";

function Kpi({ label, value, note, icon, tint, loading, na }: {
  label: string; value?: number; note?: string; icon: React.ReactNode; tint: string; loading?: boolean; na?: string;
}) {
  return (
    <div className="flex flex-col rounded-[16px] border border-line bg-white p-4 shadow-card sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-muted">{label}</span>
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-[10px]", tint)}>{icon}</span>
      </div>
      {na ? (
        <>
          <p className="mt-2 text-[26px] font-extrabold tracking-[-0.5px] text-[#98A2B3]" aria-hidden>—</p>
          <p className="text-[12px] text-muted">{na}</p>
        </>
      ) : loading ? <Skeleton className="mt-3 h-8 w-14" /> : (
        <>
          <p className="mt-2 text-[28px] font-extrabold tracking-[-0.8px] text-navy-900 ltr-text tabular">{value}</p>
          {note && <p className="text-[12px] text-muted">{note}</p>}
        </>
      )}
    </div>
  );
}

export function HandoversScreen({ roles, staffId }: { roles: Role[]; staffId: string }) {
  const t = useTranslations("handover");
  const te = useTranslations("errors");
  const locale = useLocale();
  const L = useLabels();
  const queue = useHandoffQueue();
  const act = useHandoffActions();
  const [f, setF] = useState<Filters>(NO_FILTERS);
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: "queue", dir: "asc" });
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [banner, setBanner] = useState<{ tone: "info" | "danger"; text: string; id?: string } | null>(null);

  const all = useMemo(() => queue.data ?? [], [queue.data]);
  const counts = summary(all, staffId);
  const staff = knownStaff(all);
  const rows = useMemo(() => sortTickets(applyFilters(all, f, staffId, L.reason), sort.key, sort.dir), [all, f, staffId, sort, L.reason]);
  const pg = paginate(rows, page);
  const set = (p: Partial<Filters>) => { setF((x) => ({ ...x, ...p })); setPage(1); };
  const onSort = (k: SortKey) => setSort((s) => (s.key === k ? { key: k, dir: s.dir === "asc" ? "desc" : "asc" } : { key: k, dir: k === "created" ? "desc" : "asc" }));

  async function claim(id: string) {
    setBanner(null);
    try {
      await act.claim.mutateAsync({ id });
      setBanner({ tone: "info", text: `#${reference(id)} · ${t("done.claim")}`, id });
    } catch (e) {
      setBanner({ tone: "danger", text: `#${reference(id)} · ${te(e instanceof ApiError ? e.key : "generic")}` });
    }
  }

  const updated = queue.dataUpdatedAt ? timeLabel(new Date(queue.dataUpdatedAt).toISOString(), locale) : null;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("title")} subtitle={t("subtitle")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-dashed border-line bg-white px-3 text-[12.5px] text-muted">
              <Bot className="size-4 text-[#0B6577]" aria-hidden />{t("openedBy")}
            </span>
            <Button variant="secondary" onClick={() => queue.refetch()} disabled={queue.isFetching}
              icon={<RefreshCw className={cn("size-4", queue.isFetching && "animate-spin")} aria-hidden />}>{t("refresh")}</Button>
          </div>
        } />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label={t("summary.total")} value={counts.total} note={t("summary.totalNote", { n: counts.urgent })} loading={queue.isPending} icon={<Inbox className="size-4" aria-hidden />} tint="bg-ice text-blue-600" />
        <Kpi label={t("summary.waiting")} value={counts.waiting} note={t("summary.waitingNote")} loading={queue.isPending} icon={<Hourglass className="size-4" aria-hidden />} tint="bg-[#FFF1D6] text-[#8A5300]" />
        <Kpi label={t("summary.inProgress")} value={counts.inProgress} note={t("summary.inProgressNote", { n: counts.mine })} loading={queue.isPending} icon={<Headset className="size-4" aria-hidden />} tint="bg-[#E1F3F7] text-[#0B6577]" />
        <Kpi label={t("summary.completed")} na={t("summary.completedNA")} icon={<CheckCircle2 className="size-4" aria-hidden />} tint="bg-[#EEF1F5] text-[#475467]" />
      </div>

      {banner && (
        <Alert tone={banner.tone}>
          <span className="flex flex-wrap items-center gap-3">
            <span className="ltr-text">{banner.text}</span>
            {banner.id && <Button size="sm" variant="secondary" onClick={() => { setOpen(banner.id!); setBanner(null); }}>{t("rowOpen")}</Button>}
          </span>
        </Alert>
      )}

      <Card className="overflow-hidden">
        {/* Search + filters */}
        <div className="flex flex-col gap-3 border-b border-line bg-[#FAFCFF] px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex min-w-[220px] flex-1 flex-col gap-1.5">
              <label htmlFor="ho-q" className="text-[13px] font-semibold text-navy-900">{t("filters.search")}</label>
              <div className="relative">
                <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
                <input id="ho-q" value={f.q} maxLength={60} placeholder={t("filters.searchPlaceholder")} onChange={(e) => set({ q: e.target.value })}
                  className="h-11 w-full rounded-[10px] border border-line bg-white pe-3 ps-10 text-[14px] focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-100" />
              </div>
            </div>
            <Button variant="secondary" className="md:hidden" aria-expanded={showFilters} onClick={() => setShowFilters((v) => !v)}
              icon={<SlidersHorizontal className="size-4" aria-hidden />}>{t("filters.toggle")}</Button>
            {isFiltered(f) && <Button variant="ghost" icon={<X className="size-4" aria-hidden />} onClick={() => { setF(NO_FILTERS); setPage(1); }}>{t("filters.clear")}</Button>}
          </div>
          <div className={cn("grid gap-3 sm:grid-cols-2 md:grid-cols-5", !showFilters && "hidden md:grid")}>
            <Select label={t("filters.status")} value={f.status} onChange={(e) => set({ status: e.target.value as Filters["status"] })}>
              <option value="">{t("filters.allStatuses")}</option>
              {QUEUE_STATUSES.map((s) => <option key={s} value={s}>{t(`statuses.${s}`)}</option>)}
            </Select>
            <Select label={t("filters.priority")} value={f.priority} onChange={(e) => set({ priority: e.target.value as Filters["priority"] })}>
              <option value="">{t("filters.allPriorities")}</option>
              {PRIORITIES.map((p) => <option key={p} value={p}>{t(`priorities.${p}`)}</option>)}
            </Select>
            <Select label={t("filters.reason")} value={f.reason} onChange={(e) => set({ reason: e.target.value as Filters["reason"] })}>
              <option value="">{t("filters.allReasons")}</option>
              {REASONS.map((r) => <option key={r} value={r}>{t(`reasons.${r}`)}</option>)}
            </Select>
            <Select label={t("filters.assigned")} value={f.assigned} onChange={(e) => set({ assigned: e.target.value })}>
              <option value="">{t("filters.anyone")}</option>
              <option value="me">{t("filters.me")}</option>
              <option value="unassigned">{t("filters.unassigned")}</option>
              {staff.filter((s) => s !== staffId).map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
            {/* Dates offered are the Pakistan dates of the loaded tickets, shown DD/MM/YYYY. */}
            <Select label={t("filters.created")} value={f.created} onChange={(e) => set({ created: e.target.value })}>
              <option value="">{t("filters.anyDate")}</option>
              {createdDates(all).map(({ date, n }) => <option key={date} value={date}>{pkDate(date)} ({n})</option>)}
            </Select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted">
            <span>{t("filters.note", { n: all.length })}</span>
            <span className="flex items-center gap-3">
              <label className="flex items-center gap-1.5">
                <span>{t("sort.label")}</span>
                <select value={`${sort.key}:${sort.dir}`} onChange={(e) => { const [k, d] = e.target.value.split(":"); setSort({ key: k as SortKey, dir: d as SortDir }); }}
                  className="h-8 rounded-[8px] border border-line bg-white px-2 text-[12.5px] text-ink">
                  <option value="queue:asc">{t("sort.queue")}</option>
                  {(["priority", "created", "waiting", "status"] as const).flatMap((k) => (["asc", "desc"] as const).map((d) => (
                    <option key={`${k}:${d}`} value={`${k}:${d}`}>{t(`sort.${k}`)} · {t(`sort.${d}`)}</option>
                  )))}
                </select>
              </label>
              {updated && <span>{t("updated", { time: updated })} · {t("autoRefresh")}</span>}
            </span>
          </div>
        </div>

        {queue.isPending ? (
          <div className="flex flex-col gap-3 p-5" aria-busy="true">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : queue.isError ? (
          <ErrorState title={t("loadError")} text={te(queue.error instanceof ApiError ? queue.error.key : "generic")}
            action={<Button size="sm" variant="secondary" onClick={() => queue.refetch()}>{te("retry")}</Button>} />
        ) : all.length === 0 ? (
          <EmptyState title={t("empty.title")} text={t("empty.text")} icon={<Inbox className="size-5" />} />
        ) : rows.length === 0 ? (
          <EmptyState title={t("empty.noResults")} text={t("empty.noResultsText")} icon={<Search className="size-5" />}
            action={<Button size="sm" variant="secondary" onClick={() => { setF(NO_FILTERS); setPage(1); }}>{t("filters.clear")}</Button>} />
        ) : (
          <>
            <HandoffTable rows={pg.items} staffId={staffId} onOpen={setOpen} onClaim={claim}
              claiming={act.claim.isPending ? act.claim.variables?.id ?? null : null} sort={sort} onSort={onSort} />
            {rows.length > PAGE_SIZE && (
              <nav className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-[13px] text-ink-2 sm:px-5" aria-label={t("page", { page: pg.page, pages: pg.pages })}>
                <span className="ltr-text">{t("showing", { from: (pg.page - 1) * PAGE_SIZE + 1, to: Math.min(pg.page * PAGE_SIZE, rows.length), total: rows.length })}</span>
                <span className="flex items-center gap-1.5">
                  <button type="button" aria-label={t("prev")} disabled={pg.page <= 1} onClick={() => setPage(pg.page - 1)}
                    className="grid size-9 place-items-center rounded-[10px] border border-line hover:bg-ice disabled:opacity-40"><ChevronLeft className="size-4 rtl:-scale-x-100" /></button>
                  <span>{t("page", { page: pg.page, pages: pg.pages })}</span>
                  <button type="button" aria-label={t("next")} disabled={pg.page >= pg.pages} onClick={() => setPage(pg.page + 1)}
                    className="grid size-9 place-items-center rounded-[10px] border border-line hover:bg-ice disabled:opacity-40"><ChevronRight className="size-4 rtl:-scale-x-100" /></button>
                </span>
              </nav>
            )}
          </>
        )}
      </Card>

      <SettingsCard roles={roles} />

      <Card className="flex items-start gap-3 p-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[#EEF1F5] text-[#475467]"><CircleSlash className="size-4" aria-hidden /></span>
        <div className="text-[13px]">
          <p className="font-bold text-navy-900">{t("notAvailable.title")}</p>
          <p className="text-ink-2">{t("notAvailable.items")}</p>
          <p className="text-muted">{t("notAvailable.note")}</p>
        </div>
      </Card>

      <HandoffDetail id={open} roles={roles} staffId={staffId} onClose={() => setOpen(null)} />
    </div>
  );
}
