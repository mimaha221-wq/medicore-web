// Original illustration (approved design canvas): a smiling male doctor in a white coat.
// Mirrored for right-to-left layouts so he faces the text.
export function DoctorIllustration({ height = 250, flip = false, label }: { height?: number; flip?: boolean; label: string }) {
  const sk = "#C98F64", skd = "#B27A50", hair = "#1E1B1A", coat = "#FFFFFF", coatS = "#DCE6F3", scrub = "#1C3767";
  return (
    <svg role="img" aria-label={label} viewBox="0 0 320 300" height={height} style={{ display: "block", flex: "none", maxWidth: "100%" }}>
      <g transform={flip ? "translate(320,0) scale(-1,1)" : undefined}>
        <circle cx="170" cy="150" r="128" fill="#D6E6FD" />
        <circle cx="170" cy="150" r="96" fill="#C2DAFB" />
        <path d="M44 92h10M49 87v10M276 60h12M282 54v12M262 214h8M266 210v8" stroke="#6FB1F2" strokeWidth="3" strokeLinecap="round" />
        <path d="M72 300c4-58 30-92 70-104l28-8 28 8c40 12 66 46 70 104z" fill={coat} />
        <path d="M72 300c4-58 30-92 70-104l8-2-8 106z" fill={coatS} opacity=".6" />
        <path d="M150 192l20 40 20-40-20-6z" fill={scrub} />
        <path d="M142 196l28 64 28-64 8 4-36 100-36-100z" fill="#EEF3FA" />
        <path d="M142 196l-12 6 26 52 14-22zM198 196l12 6-26 52-14-22z" fill={coat} stroke={coatS} strokeWidth="2" />
        <rect x="156" y="150" width="28" height="44" rx="12" fill={skd} />
        <ellipse cx="170" cy="112" rx="40" ry="47" fill={sk} />
        <ellipse cx="130" cy="116" rx="7" ry="11" fill={skd} /><ellipse cx="210" cy="116" rx="7" ry="11" fill={skd} />
        <path d="M130 112c-4-34 12-56 42-56 30 0 44 20 40 54-4-16-10-24-18-28-14 6-38 8-56 2-4 8-6 18-8 28z" fill={hair} />
        <path d="M134 122c2 26 14 44 36 46 22-2 34-20 36-46-4 14-10 20-16 22-6-8-34-8-40 0-6-2-12-8-16-22z" fill={hair} opacity=".92" />
        <path d="M158 146c6 5 18 5 24 0" stroke="#7A3E2B" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M150 104c4-3 10-3 14 0M176 104c4-3 10-3 14 0" stroke={hair} strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <ellipse cx="157" cy="115" rx="3.5" ry="4" fill="#1E1B1A" /><ellipse cx="183" cy="115" rx="3.5" ry="4" fill="#1E1B1A" />
        <path d="M169 118c-2 8-2 12 3 13" stroke={skd} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <path d="M146 198c-6 26-4 44 10 54M194 198c6 26 4 44-10 54" stroke="#334155" strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M156 252c4 8 24 8 28 0" stroke="#334155" strokeWidth="4" fill="none" strokeLinecap="round" />
        <circle cx="184" cy="262" r="9" fill="#94A3B8" stroke="#334155" strokeWidth="3" />
        <rect x="208" y="232" width="34" height="22" rx="4" fill="#1D63D6" /><rect x="213" y="238" width="18" height="3" rx="1.5" fill="#fff" /><rect x="213" y="244" width="24" height="3" rx="1.5" fill="#BFD7FA" />
        <path d="M108 300c2-30 8-52 20-66" stroke={coatS} strokeWidth="3" fill="none" /><path d="M232 300c-2-30-8-52-20-66" stroke={coatS} strokeWidth="3" fill="none" />
      </g>
    </svg>
  );
}
