"use client";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { unwrap } from "@/lib/api/errors";
import type { AppointmentDetail, Status } from "./logic";

const H = { hospital_id: "session" } as const;
const POLL = 30_000; // G5: polling every 15-30 s

export type ListFilter = { date?: string; status?: Status; doctorId?: string; patientId?: string };

export const keys = {
  list: (f: ListFilter) => ["appointments", "list", f] as const,
  queue: ["appointments", "queue"] as const,
  detail: (id: string) => ["appointments", "detail", id] as const,
};

async function list(f: ListFilter) {
  return unwrap(await api.GET("/api/v1/hospitals/{hospital_id}/appointments", {
    params: { path: H, query: { date: f.date, status: f.status, doctor_id: f.doctorId, patient_id: f.patientId, limit: 500 } },
  }));
}

export function useAppointments(f: ListFilter, enabled = true) {
  return useQuery({ queryKey: keys.list(f), queryFn: () => list(f), refetchInterval: POLL, enabled });
}

// The backend lists one date at a time; a week is seven list calls, a month 28-31 (read-only, not audited).
// The month view passes poll=false: it refreshes only when asked.
export function useWeek(days: string[], f: Omit<ListFilter, "date">, enabled = true, poll: number | false = 60_000) {
  return useQueries({
    queries: days.map((date) => ({ queryKey: keys.list({ ...f, date }), queryFn: () => list({ ...f, date }), refetchInterval: poll, enabled })),
  });
}

export function useQueue() {
  return useQuery({
    queryKey: keys.queue, refetchInterval: POLL,
    queryFn: async () => unwrap(await api.GET("/api/v1/hospitals/{hospital_id}/appointments/queue", { params: { path: H } })),
  });
}

// Opening one booking writes an "appointment.view" audit row on the backend,
// so this runs only when a person opens it: never prefetched, never polled.
export function useAppointmentDetail(id: string | null) {
  return useQuery({
    queryKey: keys.detail(id ?? "none"),
    enabled: !!id,
    staleTime: Infinity,
    gcTime: 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
    queryFn: async () => unwrap(await api.GET("/api/v1/hospitals/{hospital_id}/appointments/{appointment_id}", {
      params: { path: { ...H, appointment_id: id! } },
    })),
  });
}

export type AvailabilityQuery = { departmentCode?: string; doctorId?: string; date: string; days: number; walkIn: boolean; language: "en" | "ur" };
export function useAvailability(q: AvailabilityQuery | null) {
  return useQuery({
    queryKey: ["appointments", "availability", q],
    enabled: !!q && !!(q.departmentCode || q.doctorId),
    staleTime: 15_000,
    queryFn: async () => unwrap(await api.GET("/api/v1/hospitals/{hospital_id}/appointments/availability", {
      params: { path: H, query: {
        department_code: q!.departmentCode || undefined, doctor_id: q!.doctorId || undefined,
        date: q!.date, days: q!.days, walk_in: q!.walkIn, language: q!.language, limit: 200,
      } },
    })),
  });
}

// Department codes the backend already tells us about (booking rules per department).
export function useKnownDepartmentCodes() {
  return useQuery({
    queryKey: ["booking-policies"], staleTime: 60_000,
    queryFn: async () => unwrap(await api.GET("/api/v1/hospitals/{hospital_id}/booking-policies", { params: { path: H } })),
    select: (rows) => rows.map((r) => r.department_code).filter((c): c is string => !!c),
  });
}

// Patient search writes a "patient.search" audit row, so it runs only on submit.
export function usePatientSearch() {
  return useMutation({
    mutationFn: async (q: { phone: string } | { mr: string }) =>
      unwrap(await api.GET("/api/v1/hospitals/{hospital_id}/patients", { params: { path: H, query: q } })),
  });
}

function useAfterChange() {
  const qc = useQueryClient();
  return (d: AppointmentDetail) => {
    // The action's reply is the new detail: store it instead of re-reading (which would audit again).
    qc.setQueryData(keys.detail(d.id), d);
    qc.invalidateQueries({ queryKey: ["appointments", "list"] });
    qc.invalidateQueries({ queryKey: keys.queue });
    qc.invalidateQueries({ queryKey: ["appointments", "availability"] });
  };
}

type IdPath = { path: { hospital_id: string; appointment_id: string } };
const idp = (id: string): IdPath => ({ path: { ...H, appointment_id: id } });

export function useAppointmentActions() {
  const done = useAfterChange();
  const opts = { onSuccess: done };
  return {
    approve: useMutation({ ...opts, mutationFn: async (v: { id: string; note?: string }) =>
      unwrap(await api.POST("/api/v1/hospitals/{hospital_id}/appointments/{appointment_id}/approve", { params: idp(v.id), body: { note: v.note || null } })) }),
    reject: useMutation({ ...opts, mutationFn: async (v: { id: string; reason: string; note?: string }) =>
      unwrap(await api.POST("/api/v1/hospitals/{hospital_id}/appointments/{appointment_id}/reject", { params: idp(v.id), body: { reason: v.reason, note: v.note || null } })) }),
    cancel: useMutation({ ...opts, mutationFn: async (v: { id: string; by: "patient" | "hospital"; reason?: string; note?: string }) =>
      unwrap(await api.POST("/api/v1/hospitals/{hospital_id}/appointments/{appointment_id}/cancel", { params: idp(v.id), body: { by: v.by, reason: v.reason || null, note: v.note || null } })) }),
    reschedule: useMutation({ ...opts, mutationFn: async (v: { id: string; start: string; doctorId?: string }) =>
      unwrap(await api.POST("/api/v1/hospitals/{hospital_id}/appointments/{appointment_id}/reschedule", { params: idp(v.id), body: { start: v.start, doctor_id: v.doctorId ?? null } })) }),
    attendance: useMutation({ ...opts, mutationFn: async (v: { id: string; outcome: "completed" | "no_show" }) =>
      unwrap(await api.POST("/api/v1/hospitals/{hospital_id}/appointments/{appointment_id}/attendance", { params: idp(v.id), body: { outcome: v.outcome } })) }),
    book: useMutation({ ...opts, mutationFn: async (v: { doctorId: string; patientId: string; start: string; source: "staff" | "walk_in"; reason?: string; key: string }) =>
      unwrap(await api.POST("/api/v1/hospitals/{hospital_id}/appointments", { params: { path: H }, body: {
        doctor_id: v.doctorId, patient_id: v.patientId, start: v.start, source: v.source, stated_reason: v.reason || null, idempotency_key: v.key,
      } })) }),
  };
}
