"use client";
import { useQuery } from "@tanstack/react-query";
import { api, SESSION } from "@/lib/api/client";
import { unwrap } from "@/lib/api/errors";

// Opening a patient record writes a "patient.view" audit row on the backend, so it
// runs only when a person opens it: never prefetched, never polled, never refetched,
// and dropped from memory as soon as the panel closes (gcTime 0).
export function usePatientRecord(id: string | null) {
  return useQuery({
    queryKey: ["patients", "record", id ?? "none"],
    enabled: !!id,
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchOnMount: false,
    retry: false,
    queryFn: async () => unwrap(await api.GET("/api/v1/hospitals/{hospital_id}/patients/{patient_id}", {
      params: { path: { ...SESSION, patient_id: id! } },
    })),
  });
}
