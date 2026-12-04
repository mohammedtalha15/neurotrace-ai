"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { ComponentProps, PointerEvent } from "react";

// Adapted from React Bits Magnet. See docs/licenses/react-bits.txt.
export function MagneticLink({ children, ...props }: ComponentProps<typeof Link>) {
  function followPointer(event: PointerEvent<HTMLAnchorElement>) {
    if (event.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const link = event.currentTarget;
    const { left, top, width, height } = link.getBoundingClientRect();
    link.style.setProperty("--magnet-x", `${((event.clientX - left) / width - .5) * 8}px`);
    link.style.setProperty("--magnet-y", `${((event.clientY - top) / height - .5) * 8}px`);
  }

  function resetPointer(event: PointerEvent<HTMLAnchorElement>) {
    event.currentTarget.style.removeProperty("--magnet-x");
    event.currentTarget.style.removeProperty("--magnet-y");
  }

  return (
    <Link {...props} onPointerMove={followPointer} onPointerLeave={resetPointer} onPointerCancel={resetPointer}>
      {children}
      <ArrowUpRight className="magnetic-arrow" size={17} aria-hidden="true"/>
    </Link>
  );
}
