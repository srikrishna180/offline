import { useState } from "react";
import type { Card } from "~/lib/cards";
import { Icon } from "./Icon";

/** An item's picture. No good picture: the colour of its list with a symbol, never a weak one. */
export function Pic({ card, className = "", large = false, eager = false, style, sizes }: {
  card: Pick<Card, "picture" | "category">; className?: string; large?: boolean; eager?: boolean; style?: React.CSSProperties; sizes?: string;
}) {
  const [broken, setBroken] = useState<string | null>(null);
  const p = card.picture, src = p && (large ? p.src : p.small), choose = !!p?.sharp && !large;
  return (
    <div className={`pic deep-${card.category} ${className}`} style={style}>
      {src && broken !== src ? (
        <img key={src} src={src} srcSet={choose ? `${p!.small} 420w, ${p!.src} 900w` : undefined} sizes={choose ? (sizes ?? "(min-width: 48rem) 13rem, 45vw") : undefined}
          alt="" draggable={false} loading={eager ? "eager" : "lazy"} decoding="async" onError={() => setBroken(src)} />
      ) : <Icon name={card.category} className="" />}
    </div>
  );
}
