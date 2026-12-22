import { useId } from "react";

export function LogoMark({ size = 36 }: { size?: number }) {
  // Unique gradient id: two logos on one page (sidebar + drawer) must not share it.
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6FB1F2" /><stop offset="1" stopColor="#1D63D6" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill={`url(#${id})`} />
      <path d="M17 10h6v7h7v6h-7v7h-6v-7h-7v-6h7z" fill="#fff" />
      <path d="M9 21h5l2-4 3 8 2-4h10" stroke="#0A1A3A" strokeOpacity=".35" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
