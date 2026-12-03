import { useEffect, useRef, useState } from "react";

function hue(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

export function placeholderGradient(title: string) {
  const h = hue(title);
  return `linear-gradient(155deg, hsl(${h} 42% 46%), hsl(${(h + 35) % 360} 48% 22%))`;
}

/** Image that fades in once loaded, with a designed fallback when missing. */
export function Cover({
  src,
  title,
  subtitle,
  className = "",
  variant = "book",
  eager = false,
}: {
  src?: string | null;
  title: string;
  subtitle?: string | null;
  className?: string;
  variant?: "book" | "poster" | "tile";
  eager?: boolean;
}) {
  const ref = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    const img = ref.current;
    setLoaded(!!img?.complete && img.naturalWidth > 0);
  }, [src]);

  const showImage = !!src && !failed;

  return (
    <div className={`relative overflow-hidden ${className}`} style={{ background: placeholderGradient(title) }}>
      {!showImage && (
        <div className="absolute inset-0 flex flex-col justify-between p-[9%] text-white">
          <div
            className={`${variant === "book" ? "font-serif" : "font-display font-bold"} text-[clamp(10px,1.1vw,15px)] leading-tight [text-wrap:balance] line-clamp-6`}
          >
            {title}
          </div>
          {subtitle && <div className="text-[clamp(8px,0.8vw,11px)] opacity-75 line-clamp-2">{subtitle}</div>}
        </div>
      )}
      {showImage && (
        <img
          ref={ref}
          src={src!}
          alt={title}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-out ${loaded ? "opacity-100" : "opacity-0"}`}
        />
      )}
      {variant === "book" && (
        // Spine highlight + page edge, like a physical book
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(0,0,0,0.25)_0%,rgba(255,255,255,0.18)_2.5%,rgba(0,0,0,0.05)_5%,transparent_9%)]" />
      )}
    </div>
  );
}
