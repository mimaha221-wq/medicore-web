"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, SESSION } from "@/lib/api/client";
import { ensureOk, unwrap } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";

// Doctor timetables, leave, closures and sitting cancellation (F6). Reads are lists
// (not audited). Every change is audited by the backend; the role is checked there.
const P = "/api/v1/hospitals/{hospital_id}" as const;
export const dkeys = {
  schedules: (id: string) => ["doctors", id, "schedules"] as const,
  leave: (id: string) => ["doctors", id, "leave"] as const,
  closures: ["closures"] as const,
};


export function useSchedules(doctorId: string | null) {
  return useQuery({
    queryKey: dkeys.schedules(doctorId ?? "none"), enabled: !!doctorId, retry: false, staleTime: 30_000,
    queryFn: async () => unwrap(await api.GET(`${P}/doctors/{doctor_id}/schedules`, { params: { path: { ...SESSION, doctor_id: doctorId! } } })),
  });
}
export function useLeave(doctorId: string | null) {
  return useQuery({
    queryKey: dkeys.leave(doctorId ?? "none"), enabled: !!doctorId, retry: false, staleTime: 30_000,
    queryFn: async () => unwrap(await api.GET(`${P}/doctors/{doctor_id}/unavailability`, { params: { path: { ...SESSION, doctor_id: doctorId! } } })),
  });
}

export function useDoctorActions(doctorId: string | null) {
  const qc = useQueryClient();
  const bookingsChanged = () => qc.invalidateQueries({ queryKey: ["appointments"] });
  return {
    addSchedule: useMutation({
      mutationFn: async (body: components["schemas"]["ScheduleIn"]) =>
        unwrap(await api.POST(`${P}/doctors/{doctor_id}/schedules`, { params: { path: { ...SESSION, doctor_id: doctorId! } }, body })),
      onSuccess: () => qc.invalidateQueries({ queryKey: dkeys.schedules(doctorId!) }),
    }),
    deleteSchedule: useMutation({
      mutationFn: async (id: string) => ensureOk(await api.DELETE(`${P}/schedules/{schedule_id}`, { params: { path: { ...SESSION, schedule_id: id } } })),
      onSuccess: () => qc.invalidateQueries({ queryKey: dkeys.schedules(doctorId!) }),
    }),
    addLeave: useMutation({
      mutationFn: async (body: components["schemas"]["LeaveIn"]) =>
        unwrap(await api.POST(`${P}/doctors/{doctor_id}/unavailability`, { params: { path: { ...SESSION, doctor_id: doctorId! } }, body })),
      onSuccess: (r) => { qc.invalidateQueries({ queryKey: dkeys.leave(doctorId!) }); if (r.affected?.cancelled) bookingsChanged(); },
    }),
    deleteLeave: useMutation({
      mutationFn: async (id: string) => ensureOk(await api.DELETE(`${P}/unavailability/{leave_id}`, { params: { path: { ...SESSION, leave_id: id } } })),
      onSuccess: () => qc.invalidateQueries({ queryKey: dkeys.leave(doctorId!) }),
    }),
    cancelSitting: useMutation({
      mutationFn: async (body: components["schemas"]["SittingCancelIn"]) =>
        unwrap(await api.POST(`${P}/doctors/{doctor_id}/sittings/cancel`, { params: { path: { ...SESSION, doctor_id: doctorId! } }, body })),
      onSuccess: () => bookingsChanged(),
    }),
  };
}

export function useClosureActions() {
  const qc = useQueryClient();
  return {
    add: useMutation({
      mutationFn: async (body: components["schemas"]["ClosureIn"]) => unwrap(await api.POST(`${P}/closures`, { params: { path: SESSION }, body })),
      onSuccess: (r) => { qc.invalidateQueries({ queryKey: dkeys.closures }); if (r.affected?.cancelled) qc.invalidateQueries({ queryKey: ["appointments"] }); },
    }),
    remove: useMutation({
      mutationFn: async (id: string) => ensureOk(await api.DELETE(`${P}/closures/{closure_id}`, { params: { path: { ...SESSION, closure_id: id } } })),
      onSuccess: () => qc.invalidateQueries({ queryKey: dkeys.closures }),
    }),
  };
}
