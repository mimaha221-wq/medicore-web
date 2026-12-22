"use client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ApiError } from "@/lib/api/errors";

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        networkMode: "always",
        refetchOnWindowFocus: true,
        // Never retry auth/role/not-found errors; retry transient ones once.
        retry: (count, e) => !(e instanceof ApiError && [401, 403, 404].includes(e.status)) && count < 1,
      },
      // F7: "always" = when the network is down a request fails at once with "connection lost",
      // instead of waiting silently and being sent later without the person knowing.
      mutations: { retry: false, networkMode: "always" },
    },
  }));
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
