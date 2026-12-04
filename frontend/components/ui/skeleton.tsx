import type { ComponentProps } from "react";

// Adapted from shadcn/ui Skeleton. See docs/licenses/shadcn.txt.
export function Skeleton({ className = "", ...props }: ComponentProps<"div">) {
  return <div data-slot="skeleton" className={`skeleton ${className}`} {...props}/>;
}
