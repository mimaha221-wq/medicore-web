"use client";
import { useQuery } from "@tanstack/react-query";
import { api, SESSION } from "@/lib/api/client";
import { unwrap } from "@/lib/api/errors";

// Hospital closures (receptionist may read). Read-only, not audited.
export function useClosures(enabled = true) {
  return useQuery({
    queryKey: ["closures"], enabled, retry: false, refetchInterval: 120_000,
    queryFn: async () => unwrap(await api.GET("/api/v1/hospitals/{hospital_id}/closures", { params: { path: SESSION } })),
  });
}

