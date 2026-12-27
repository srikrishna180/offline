import { useEffect, useRef } from "react";
import { Icon } from "./Icon";

/** The browser's own dialog: it keeps the focus inside and closes with Escape. */
export function Sheet({ label, onClose, whole = false, children }: { label: string; onClose: () => void; whole?: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!, before = document.documentElement.style.overflow;
    if (!d.open) d.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = before; };
  }, []);
  return (
    <dialog ref={ref} aria-label={label} className={whole ? "whole night" : "sheet"} onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}>
      <div className={whole ? "min-h-full" : "relative p-6 pt-16 sm:p-8 sm:pt-16"}>
        <button type="button" aria-label="Close" onClick={() => ref.current!.close()} className={`round glass absolute z-10 ${whole ? "top-[max(1rem,env(safe-area-inset-top))] left-5" : "top-4 right-4"}`}>
          <Icon name="x" />
        </button>
        {children}
      </div>
    </dialog>
  );
}
