"use client";

import type { PointerEvent, ReactNode } from "react";

// Adapted from React Bits Spotlight Card. See docs/licenses/react-bits.txt.
export function SpotlightCard({ children, className }: { children: ReactNode; className: string }) {
  function move(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== "mouse") return;
    const card = event.currentTarget;
    const bounds = card.getBoundingClientRect();
    card.style.setProperty("--mouse-x", `${event.clientX - bounds.left}px`);
    card.style.setProperty("--mouse-y", `${event.clientY - bounds.top}px`);
  }

  return <article className={`card-spotlight ${className}`} onPointerMove={move}>{children}</article>;
}
