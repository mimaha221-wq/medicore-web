"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, SESSION as H } from "@/lib/api/client";
import { unwrap } from "@/lib/api/errors";
import { unsentQuery, type Lang, type UnsentFilter } from "./logic";

// None of these lists is audited when read, so they may refresh on a timer
// (plan decision: 15-30 s). The contact read is different: it creates consent
// preference rows, so it runs only when a supervisor presses the button.
export const LIST_POLL = 30_000;
const P = "/api/v1/hospitals/{hospital_id}/whatsapp" as const;

export const wkeys = {
  // The sidebar's SafetyStatus uses the same two keys, so it refreshes too.
  sending: ["whatsapp", "sending"] as const,
  reminders: ["whatsapp", "reminders"] as const,
  readiness: ["whatsapp", "readiness"] as const,
  wording: ["whatsapp", "wording"] as const,
  templates: ["whatsapp", "templates"] as const,
  unsent: (f: UnsentFilter) => ["whatsapp", "unsent", f] as const,
  unsentAll: ["whatsapp", "unsent"] as const,
  skipped: ["whatsapp", "skipped"] as const,
  alerts: (all: boolean) => ["whatsapp", "alerts", all] as const,
  alertsAll: ["whatsapp", "alerts"] as const,
};

const opts = { retry: false as const };

export function useSending(enabled: boolean) {
  return useQuery({ ...opts, queryKey: wkeys.sending, enabled, refetchInterval: LIST_POLL,
    queryFn: async () => unwrap(await api.GET(`${P}/sending`, { params: { path: H } })) });
}
export function useReminders(enabled: boolean) {
  return useQuery({ ...opts, queryKey: wkeys.reminders, enabled, refetchInterval: LIST_POLL,
    queryFn: async () => unwrap(await api.GET(`${P}/reminders`, { params: { path: H } })) });
}
export function useReadiness(enabled: boolean) {
  return useQuery({ ...opts, queryKey: wkeys.readiness, enabled,
    queryFn: async () => unwrap(await api.GET(`${P}/readiness`, { params: { path: H } })) });
}
export function useWording(enabled: boolean) {
  return useQuery({ ...opts, queryKey: wkeys.wording, enabled,
    queryFn: async () => unwrap(await api.GET(`${P}/wording`, { params: { path: H } })) });
}
export function useTemplates(enabled: boolean) {
  return useQuery({ ...opts, queryKey: wkeys.templates, enabled,
    queryFn: async () => unwrap(await api.GET(`${P}/templates`, { params: { path: H } })) });
}
export function useUnsent(f: UnsentFilter, enabled = true) {
  return useQuery({ ...opts, queryKey: wkeys.unsent(f), enabled, refetchInterval: LIST_POLL,
    queryFn: async () => unwrap(await api.GET(`${P}/unsent`, { params: { path: H, query: unsentQuery(f) } })) });
}
export function useSkipped(enabled = true) {
  return useQuery({ ...opts, queryKey: wkeys.skipped, enabled, refetchInterval: LIST_POLL,
    queryFn: async () => unwrap(await api.GET(`${P}/skipped-replies`, { params: { path: H, query: { limit: 500 } } })) });
}
export function useAlerts(includeAcknowledged: boolean, enabled: boolean) {
  return useQuery({ ...opts, queryKey: wkeys.alerts(includeAcknowledged), enabled, refetchInterval: LIST_POLL,
    queryFn: async () => unwrap(await api.GET(`${P}/alerts`, { params: { path: H, query: { include_acknowledged: includeAcknowledged } } })) });
}

// Supervisor only. Creates the chat's preference rows if missing (backend
// consent.ensure_preference), so it is a click-only mutation: never cached,
// prefetched or polled.
export function useContact() {
  return useMutation({
    mutationFn: async (conversationId: string) =>
      unwrap(await api.GET(`${P}/conversations/{conversation_id}/contact`, { params: { path: { ...H, conversation_id: conversationId } } })),
  });
}

export function useWhatsAppActions() {
  const qc = useQueryClient();
  const refresh = (...keys: readonly (readonly unknown[])[]) => () => Promise.all(keys.map((k) => qc.invalidateQueries({ queryKey: k })));
  return {
    pauseSending: useMutation({
      onSuccess: (d) => { qc.setQueryData(wkeys.sending, d); qc.invalidateQueries({ queryKey: wkeys.reminders }); },
      mutationFn: async (reason: string) => unwrap(await api.POST(`${P}/sending/disable`, { params: { path: H }, body: { reason } })),
    }),
    pauseReminders: useMutation({
      onSuccess: (d) => qc.setQueryData(wkeys.reminders, d),
      mutationFn: async (reason: string) => unwrap(await api.POST(`${P}/reminders/disable`, { params: { path: H }, body: { reason } })),
    }),
    timing: useMutation({
      onSuccess: (d) => qc.setQueryData(wkeys.reminders, d),
      mutationFn: async (v: { evening_time: string; quiet_start: string; quiet_end: string }) =>
        unwrap(await api.PUT(`${P}/reminders/timing`, { params: { path: H }, body: v })),
    }),
    approve: useMutation({
      onSuccess: refresh(wkeys.wording, wkeys.readiness, wkeys.sending, wkeys.reminders),
      mutationFn: async (v: { wording_key: string; language: Lang; version: string; legal_review_confirmed: boolean }) =>
        unwrap(await api.POST(`${P}/wording/approve`, { params: { path: H }, body: v })),
    }),
    revoke: useMutation({
      onSuccess: refresh(wkeys.wording, wkeys.readiness, wkeys.sending, wkeys.reminders),
      mutationFn: async (v: { wording_key: string; language: Lang }) =>
        unwrap(await api.POST(`${P}/wording/revoke`, { params: { path: H }, body: v })),
    }),
    register: useMutation({
      onSuccess: refresh(wkeys.templates, wkeys.reminders),
      mutationFn: async (v: { purpose: string; language: Lang; meta_name: string; meta_language_code: string; approved_text: string; version: string }) =>
        unwrap(await api.POST(`${P}/templates/register`, { params: { path: H }, body: v })),
    }),
    metaStatus: useMutation({
      onSuccess: refresh(wkeys.templates, wkeys.reminders),
      mutationFn: async (v: { meta_name: string; meta_language_code: string; event?: string | null; new_category?: string | null }) =>
        unwrap(await api.POST(`${P}/templates/meta-status`, { params: { path: H }, body: v })) as { switched_off?: number },
    }),
    ackUnsent: useMutation({
      onSuccess: refresh(wkeys.unsentAll),
      mutationFn: async (id: string) =>
        unwrap(await api.POST(`${P}/unsent/{outbound_id}/acknowledge`, { params: { path: { ...H, outbound_id: id } } })),
    }),
    ackAlert: useMutation({
      onSuccess: refresh(wkeys.alertsAll),
      mutationFn: async (id: string) =>
        unwrap(await api.POST(`${P}/alerts/{alert_id}/acknowledge`, { params: { path: { ...H, alert_id: id } } })),
    }),
    link: useMutation({
      mutationFn: async (v: { preference_id: string; patient_id: string }) =>
        unwrap(await api.POST(`${P}/consent/link`, { params: { path: H }, body: v })) as { result?: string },
    }),
    desk: useMutation({
      mutationFn: async (v: { preference_id: string; patient_id: string; action: "opt_in" | "opt_out"; template_language?: Lang | null }) =>
        unwrap(await api.POST(`${P}/consent/desk`, { params: { path: H }, body: v })),
    }),
  };
}
