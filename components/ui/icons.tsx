const paths = {
  arrow: "M4 12h15m-6-6 6 6-6 6",
  back: "M20 12H5m6-6-6 6 6 6",
  play: "M7 4.5v15l12-7.5z",
  pause: "M8 5v14M16 5v14",
  replay: "M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5",
  reset: "M5 5l14 14M19 5 5 19",
  next: "M6 5l9 7-9 7zM18.5 5v14",
  captions: "M3 6h18v12H3zM7 11h4m-4 3h7m3-3h-3m3 3h0",
  check: "M4.5 12.5l5 5 10-11",
  leaf: "M5 19C5 9 11 4 20 4c0 10-5 15-13 14M5 21c1-6 4-9 9-11",
  eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
  key: "M12 3v3m0 12v3M3 12h3m12 0h3M6 6l2 2m8 8 2 2M18 6l-2 2M8 16l-2 2M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  limit: "M12 3 2.5 20h19zM12 10v4.5m0 2.7v.1",
  inferred: "M4 14c2.5-5 5.5-5 8-2s5.5 3 8-2",
  unknown: "M8.5 9a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.2-1.5 2.3M12 18.2v.1",
} as const;

export function Icon({ name, size = 22, className }: { name: keyof typeof paths; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={name === "play" || name === "next" ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className ?? ""}`} aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}

export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className="shrink-0">
      <rect width="48" height="48" rx="11" fill="#1f3b2d" />
      <path d="M4 34 17 12l6 9 5-7 16 20v3a7 7 0 0 1-7 7H11a7 7 0 0 1-7-7z" fill="#dde8e6" />
      <path d="M17 12l6 9-3 4-4-4-5 3zM28 14l9 11-5-2-4 3-2-5z" fill="#fff" />
      <path d="M4 36c8-8 14-5 20-2s12 3 20-2v5a7 7 0 0 1-7 7H11a7 7 0 0 1-7-7z" fill="#6e8b3d" />
      <path d="M25 44c-1-4 4-5 2-9l3 0c3 4-1 5 1 9z" fill="#1e7fa8" />
    </svg>
  );
}
