import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";

/** A round button with a small list under it. */
export function Menu({ label, button, children }: { label: string; button: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const { key } = useLocation();
  useEffect(() => setOpen(false), [key]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); box.current?.querySelector("button")?.focus(); } };
    document.addEventListener("pointerdown", away);
    document.addEventListener("focusin", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("focusin", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button type="button" aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)} className="round glass overflow-hidden">{button}</button>
      {open && (
        <div onClick={() => setOpen(false)} className="pop absolute top-[3.25rem] right-0 z-50 w-60 origin-top-right rounded-panel bg-panel p-2 text-ink shadow-2xl ring-1 ring-line">
          {children}
        </div>
      )}
    </div>
  );
}
