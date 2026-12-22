import { execSync } from "node:child_process";

// Read-only checks against the LOCAL development database (counts only), so a test can
// prove what the backend wrote (audit rows) and what it did not change.
export const DEMO_HOSPITAL = process.env.E2E_DEMO_HOSPITAL ?? "992f9886-5688-4e51-888d-2fb2ac56922f";
export function sql(q: string): string {
  if (!/^\s*select\b/i.test(q)) throw new Error("read-only queries only");
  // A superuser (or the owner role) is needed to count rows across hospitals (RLS). Defaults = this dev container.
  const e = process.env;
  const conn = `-h ${e.E2E_PGHOST ?? "/tmp"} -p ${e.E2E_PGPORT ?? "5432"} -U ${e.E2E_PGUSER ?? "postgres"} -d ${e.E2E_PGDATABASE ?? "medicore"}`;
  return execSync(`psql ${conn} -Atc ${JSON.stringify(q.replace(/\s+/g, " "))}`, { encoding: "utf8" }).trim();
}
export function audits(hospital: string, action: string): number {
  return Number(sql(`select count(*) from audit_logs where hospital_id='${hospital}' and action='${action}'`));
}
/** A fingerprint of the demo hospital's timetable, leave and closures, to prove tests never changed them. */
export function demoScheduleFingerprint(): string {
  return sql(`select md5(coalesce((select string_agg(id::text||weekday||start_time||end_time, ',' order by id) from doctor_schedules where hospital_id='${DEMO_HOSPITAL}'),'')
    || coalesce((select string_agg(id::text||starts_at||ends_at, ',' order by id) from doctor_unavailability where hospital_id='${DEMO_HOSPITAL}'),'')
    || coalesce((select string_agg(id::text||starts_on||ends_on, ',' order by id) from hospital_closures where hospital_id='${DEMO_HOSPITAL}'),'')
    || coalesce((select string_agg(id::text||status, ',' order by id) from clinic_sessions where hospital_id='${DEMO_HOSPITAL}'),''))`);
}
