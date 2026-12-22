import { Lock } from "lucide-react";

// A switch that can only show its state. Turning live features on is never
// possible from this dashboard unless the server's lock is lifted (deployment approval).
export function LockedToggle({ label, on, note, onLabel, offLabel }:
  { label: string; on: boolean; note?: string; onLabel: string; offLabel: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-[12px] border border-line bg-white px-4 py-3">
      <div>
        <p className="text-[14px] font-semibold text-navy-900">{label}</p>
        {note && <p className="text-[12.5px] text-muted">{note}</p>}
      </div>
      <span className="flex items-center gap-2">
        <span className="text-[12px] font-semibold text-muted">{on ? onLabel : offLabel}</span>
        <span role="switch" aria-checked={on} aria-disabled="true" aria-label={label}
          className={`relative inline-flex h-6 w-11 items-center rounded-full ${on ? "bg-blue-600" : "bg-[#CBD5E4]"} cursor-not-allowed`}>
          <span className={`absolute size-5 rounded-full bg-white shadow transition-all ${on ? "end-0.5" : "start-0.5"}`} />
        </span>
        <Lock className="size-3.5 text-muted" aria-hidden />
      </span>
    </div>
  );
}
