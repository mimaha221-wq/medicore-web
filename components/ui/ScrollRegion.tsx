import type { ReactNode } from "react";
import { cn } from "@/lib/ui/cn";

// A box that scrolls sideways on small screens (wide tables). It can take keyboard
// focus, so people who do not use a mouse can scroll it with the arrow keys (WCAG 2.1.1).
export function ScrollRegion({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="region" aria-label={label} tabIndex={0}
      className={cn("overflow-x-auto focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-100", className)}>
      {children}
    </div>
  );
}
