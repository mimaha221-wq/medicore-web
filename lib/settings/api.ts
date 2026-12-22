"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, SESSION } from "@/lib/api/client";
import { unwrap } from "@/lib/api/errors";
import type { PolicyBody } from "./logic";

// Same key as the dashboard's connection card, so both show the same data.
export const POLICIES_KEY = ["booking-policies"] as const;

export function usePolicies() {
  return useQuery({
    queryKey: POLICIES_KEY,
    refetchInterval: 30_000,
    retry: false,
    queryFn: async () => unwrap(await api.GET("/api/v1/hospitals/{hospital_id}/booking-policies", { params: { path: SESSION } })),
  });
}

// Admin only (the backend refuses others with 403). Creates or replaces one set of rules; audited as policy.update.
export function useSavePolicy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: PolicyBody) =>
      unwrap(await api.PUT("/api/v1/hospitals/{hospital_id}/booking-policies", { params: { path: SESSION }, body })),
    onSettled: () => qc.invalidateQueries({ queryKey: POLICIES_KEY }),
  });
}
