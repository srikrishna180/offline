import { useEffect } from "react";
import { useNavigate } from "react-router";

/** Modal sheet that slides up; closing navigates back to `closeTo`. */
export function Sheet({
  closeTo,
  children,
  dark = false,
  wide = false,
}: {
  closeTo: string;
  children: React.ReactNode;
  dark?: boolean;
  wide?: boolean;
}) {
  const navigate = useNavigate();
  const close = () => navigate(closeTo, { preventScrollReset: true, viewTransition: true });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [closeTo]);

  return (
    <div className={`fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6 ${dark ? "dark" : ""}`}>
      <div onClick={close} className="absolute inset-0 animate-fade-in bg-black/45 backdrop-blur-md" />
      <div
        role="dialog"
        aria-modal="true"
        className={`relative max-h-[92vh] w-full ${wide ? "sm:max-w-3xl" : "sm:max-w-2xl"} animate-sheet-up overflow-y-auto overscroll-contain rounded-t-[28px] bg-white text-neutral-900 shadow-2xl sm:rounded-[28px] dark:bg-[#1c1c1e] dark:text-neutral-100`}
      >
        <button
          onClick={close}
          aria-label="Close"
          className="absolute right-4 top-4 z-10 grid size-8 place-items-center rounded-full bg-black/30 text-white backdrop-blur-md transition hover:bg-black/50"
        >
          <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M2 2l8 8M10 2l-8 8" />
          </svg>
        </button>
        {children}
      </div>
    </div>
  );
}
