"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { unwrap } from "@/lib/api/errors";
import type { Chat, TicketResult } from "./logic";

const H = { hospital_id: "session" } as const;
export const QUEUE_POLL = 15_000; // G6: the queue refreshes every 15 s (reading it is not audited)

export const hkeys = {
  queue: ["handovers", "queue"] as const,
  chat: (id: string) => ["handovers", "chat", id] as const,
  settings: ["handovers", "settings"] as const,
  contact: (conversationId: string) => ["handovers", "contact", conversationId] as const,
};

// Open + claimed tickets (the backend's maximum is 500; it refuses status=resolved).
export function useHandoffQueue() {
  return useQuery({
    queryKey: hkeys.queue,
    refetchInterval: QUEUE_POLL,
    queryFn: async () => unwrap(await api.GET("/api/v1/hospitals/{hospital_id}/whatsapp/handoffs", { params: { path: H, query: { limit: 500 } } })),
  });
}

// Reading a chat writes a "handoff.read" audit row and decrypts the messages,
// so it runs only when a person opens it: never prefetched, never polled.
export function useHandoffChat(id: string | null) {
  return useQuery({
    queryKey: hkeys.chat(id ?? "none"),
    enabled: !!id,
    staleTime: Infinity,
    gcTime: 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
    queryFn: async () => unwrap(await api.GET("/api/v1/hospitals/{hospital_id}/whatsapp/handoffs/{ticket_id}", {
      params: { path: { ...H, ticket_id: id! } },
    })),
  });
}

// Supervisor and admin only (the backend refuses others with 403).
export function useHandoffSettings(enabled: boolean) {
  return useQuery({
    queryKey: hkeys.settings, enabled, staleTime: 60_000, retry: false,
    queryFn: async () => unwrap(await api.GET("/api/v1/hospitals/{hospital_id}/whatsapp/handoff-settings", { params: { path: H } })),
  });
}

export function useSaveHandoffSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { timeout_minutes: number; desk_hours: string | null }) =>
      unwrap(await api.PUT("/api/v1/hospitals/{hospital_id}/whatsapp/handoff-settings", { params: { path: H }, body: v })),
    onSuccess: (d) => qc.setQueryData(hkeys.settings, d),
  });
}

// Supervisor only. Shows whether the chat's WhatsApp contact is linked to a
// patient record and whether it opted out. Runs only when a supervisor asks.
export function useLinkedContact() {
  return useMutation({
    mutationFn: async (conversationId: string) =>
      unwrap(await api.GET("/api/v1/hospitals/{hospital_id}/whatsapp/conversations/{conversation_id}/contact", {
        params: { path: { ...H, conversation_id: conversationId } },
      })),
  });
}

// Patient bookings for a linked patient id (same list route F1 uses; not audited).
export function useLinkedBookings(patientId: string | null) {
  return useQuery({
    queryKey: ["appointments", "list", { patientId }],
    enabled: !!patientId,
    queryFn: async () => unwrap(await api.GET("/api/v1/hospitals/{hospital_id}/appointments", {
      params: { path: H, query: { patient_id: patientId!, limit: 20 } },
    })),
  });
}

type Tid = { path: { hospital_id: string; ticket_id: string } };
const tid = (id: string): Tid => ({ path: { ...H, ticket_id: id } });

export function useHandoffActions() {
  const qc = useQueryClient();
  // The action's reply is stored on the open chat instead of re-reading it (which would audit again).
  const applyTicket = (r: TicketResult) => {
    qc.setQueryData<Chat>(hkeys.chat(r.ticket_id), (c) => c && { ...c, ticket: { ...c.ticket, status: r.status, claimed_by: r.claimed_by, claimed_at: r.claimed_at } });
    qc.invalidateQueries({ queryKey: hkeys.queue });
  };
  return {
    claim: useMutation({
      onSuccess: applyTicket,
      mutationFn: async (v: { id: string; force?: boolean }) =>
        unwrap(await api.POST("/api/v1/hospitals/{hospital_id}/whatsapp/handoffs/{ticket_id}/claim", { params: tid(v.id), body: { force: !!v.force } })),
    }),
    release: useMutation({
      onSuccess: applyTicket,
      mutationFn: async (id: string) => unwrap(await api.POST("/api/v1/hospitals/{hospital_id}/whatsapp/handoffs/{ticket_id}/release", { params: tid(id) })),
    }),
    close: useMutation({
      onSuccess: applyTicket,
      mutationFn: async (id: string) => unwrap(await api.POST("/api/v1/hospitals/{hospital_id}/whatsapp/handoffs/{ticket_id}/close", { params: tid(id) })),
    }),
    reply: useMutation({
      onSuccess: () => qc.invalidateQueries({ queryKey: hkeys.queue }),
      mutationFn: async (v: { id: string; text: string }) =>
        unwrap(await api.POST("/api/v1/hospitals/{hospital_id}/whatsapp/handoffs/{ticket_id}/reply", { params: tid(v.id), body: { text: v.text, follow_up: false } })),
    }),
    followUp: useMutation({
      onSuccess: () => qc.invalidateQueries({ queryKey: hkeys.queue }),
      mutationFn: async (id: string) =>
        unwrap(await api.POST("/api/v1/hospitals/{hospital_id}/whatsapp/handoffs/{ticket_id}/reply", { params: tid(id), body: { follow_up: true } })),
    }),
  };
}
