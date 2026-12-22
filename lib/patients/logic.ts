import type { components } from "@/lib/api/schema";

export type PatientRecord = components["schemas"]["PatientDetail"];

/** Age in whole years on a date (Pakistan date string YYYY-MM-DD), or null. */
export function ageOn(dob: string | null | undefined, today: string): number | null {
  if (!dob || !/^\d{4}-\d{2}-\d{2}$/.test(dob)) return null;
  const [y, m, d] = dob.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  let age = ty - y;
  if (tm < m || (tm === m && td < d)) age -= 1;
  return age >= 0 ? age : null;
}

/** The top bar hands its text over as ?q=. Only text the backend can search by is used. */
export function topBarQuery(q: string | null): string {
  return (q ?? "").trim().slice(0, 32);
}
