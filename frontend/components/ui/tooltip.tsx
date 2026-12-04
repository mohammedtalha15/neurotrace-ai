"use client";

import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import type { ReactElement } from "react";

// Adapted from shadcn/ui Tooltip. See docs/licenses/shadcn.txt.
export const TooltipProvider = TooltipPrimitive.Provider;

export function Tooltip({ label, children }: { label: string; children: ReactElement }) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Content className="control-tooltip" side="bottom" sideOffset={7} collisionPadding={10}>
        {label}
        <TooltipPrimitive.Arrow className="control-tooltip-arrow"/>
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Root>
  );
}
