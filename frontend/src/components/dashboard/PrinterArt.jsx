export function PrinterArt({ className = '' }) {
  return (
    <svg viewBox="0 0 420 220" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="body" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f8fafc" />
          <stop offset="1" stopColor="#dbe4f3" />
        </linearGradient>
        <linearGradient id="sheet" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#22d3ee" />
          <stop offset="0.35" stopColor="#a855f7" />
          <stop offset="0.7" stopColor="#f59e0b" />
          <stop offset="1" stopColor="#ec4899" />
        </linearGradient>
      </defs>
      <ellipse cx="250" cy="190" rx="120" ry="16" fill="rgba(0,0,0,0.25)" />
      <rect x="70" y="78" width="250" height="96" rx="18" fill="url(#body)" />
      <rect x="92" y="48" width="150" height="46" rx="12" fill="#1e293b" />
      <rect x="108" y="60" width="118" height="18" rx="6" fill="#38bdf8" opacity="0.85" />
      <rect x="250" y="96" width="92" height="58" rx="8" fill="url(#sheet)" />
      <rect x="268" y="108" width="58" height="8" rx="3" fill="white" opacity="0.85" />
      <rect x="268" y="122" width="42" height="6" rx="3" fill="white" opacity="0.7" />
      <circle cx="118" cy="148" r="10" fill="#7c3aed" />
      <circle cx="150" cy="148" r="10" fill="#0ea5e9" />
      <rect x="188" y="136" width="70" height="22" rx="8" fill="#0f172a" />
    </svg>
  );
}
