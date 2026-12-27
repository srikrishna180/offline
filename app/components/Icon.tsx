const strip = <><rect x="3.5" y="5" width="17" height="14" rx="2.5" /><path d="M8 5v14M16 5v14M3.5 12h17M3.5 8.5H8M3.5 15.5H8M16 8.5h4.5M16 15.5h4.5" /></>;

/** Our own simple line symbols. (Apple's SF Symbols may not be used on websites.) */
const PATHS: Record<string, React.ReactNode> = {
  today: <><rect x="5" y="9" width="14" height="11.5" rx="3" /><path d="M7 6h10M9 3.2h6" /></>,
  browse: <><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></>,
  done: <><circle cx="12" cy="12" r="8.5" /><path d="m8.3 12.3 2.5 2.5 5-5.4" /></>,
  search: <><circle cx="10.8" cy="10.8" r="6.3" /><path d="m15.6 15.6 4.4 4.4" /></>,
  film: strip,
  watch: strip,
  books: <path d="M12 6.8C10 5.2 7 4.7 3.5 5v13.2c3.5-.3 6.5.2 8.5 1.8 2-1.6 5-2.1 8.5-1.8V5c-3.5-.3-6.5.2-8.5 1.8zM12 6.8V20" />,
  travel: <path d="M3 13.2 21 4l-5.5 16-3.7-6.7zM11.8 13.3 21 4" />,
  food: <path d="M7 3.5v17M4.5 3.5v4.3a2.5 2.5 0 0 0 5 0V3.5M17 20.5v-7M17 13.5c-2 0-2.8-2-2.8-4.8 0-3 1.3-5.2 2.8-5.2z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  bookmark: <path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4.3L6 20V5a1 1 0 0 1 1-1z" />,
  bookmarkFill: <path fill="currentColor" d="M7 4h10a1 1 0 0 1 1 1v15l-6-4.3L6 20V5a1 1 0 0 1 1-1z" />,
  check: <path d="m5 12.7 4.6 4.6L19 7.2" />,
  up: <path d="m6 15 6-6 6 6" />,
  right: <path d="m9 6 6 6-6 6" />,
  back: <path d="m15 5-7 7 7 7" />,
  more: <path strokeWidth="3" d="M5.5 12h.01M12 12h.01M18.5 12h.01" />,
  go: <><path d="M12 3.5 20.5 12 12 20.5 3.5 12z" /><path d="M9.5 14.5v-2a1.5 1.5 0 0 1 1.5-1.5h3.5M12.8 9l2 2-2 2" /></>,
  near: <path d="M20 4 4 11l7 2 2 7z" />,
  timer: <><circle cx="12" cy="13" r="7.5" /><path d="M12 13V8.5M9.5 2.8h5" /></>,
  moon: <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />,
  out: <path d="M7 17 17 7M9 7h8v8" />,
  play: <><rect x="3.5" y="5.5" width="17" height="13" rx="3.5" /><path d="m10.5 9.5 4 2.5-4 2.5z" /></>,
  pencil: <path d="m4.5 19.5 1-4L16 5l3 3L8.5 18.5zM14 7l3 3" />,
  image: <><rect x="3.5" y="5" width="17" height="14" rx="3" /><path d="m4 16.5 4.5-4.5 3.5 3.5 2.5-2.5 5.5 5" /><circle cx="15.5" cy="9.3" r="1.2" /></>,
  trash: <path d="M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7M10.5 10.5V16M13.5 10.5V16" />,
  undo: <path d="M8 5 4 9l4 4M4.5 9H14a5.5 5.5 0 0 1 0 11h-3" />,
  heart: <path fill="currentColor" d="M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20z" />,
  swirl: <path d="M4 6h16M6 10h12M9 14h8M11 18h4" />,
  flame: <path d="M12 3c1 3.5 5.5 5.5 5.5 10.5a5.5 5.5 0 0 1-11 0C6.5 11 8 9.5 9 8c.5 1.5 1 2 1.8 2.3C10.5 8 11 5 12 3z" />,
  dice: <><rect x="4" y="4" width="16" height="16" rx="4" /><path strokeWidth="2.6" d="M8.7 8.7h.01M15.3 8.7h.01M12 12h.01M8.7 15.3h.01M15.3 15.3h.01" /></>,
  signout: <path d="M10 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H10M15 8l4 4-4 4M19 12H9.5" />,
};

export function Icon({ name, className = "size-[1.35em]" }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`} aria-hidden>
      {PATHS[name]}
    </svg>
  );
}
