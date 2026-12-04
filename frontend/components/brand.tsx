"use client";

import type { MouseEvent } from "react";
import { brand } from "@/lib/content";

export function Brand({ compact = false }: { compact?: boolean }) {
  function reloadHome(event: MouseEvent<HTMLAnchorElement>) {
    if (window.location.pathname !== "/" || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    event.preventDefault();
    window.history.replaceState(window.history.state, "", "/");
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    window.location.reload();
  }

  return (
    <a className="brand" href="/" aria-label={brand.name} onClick={reloadHome}>
      <img src="/branding/neurotrace.svg" width={36} height={36} alt=""/>
      <img className="brand-light" src="/branding/neurotrace-light.svg" width={36} height={36} alt=""/>
      {!compact && <span>{brand.name}<i>.</i></span>}
    </a>
  );
}
