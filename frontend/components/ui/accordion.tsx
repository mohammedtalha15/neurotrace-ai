"use client";

import * as AccordionPrimitive from "@radix-ui/react-accordion";
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

// Adapted from shadcn/ui Accordion. See docs/licenses/shadcn.txt.
export function Accordion({ items, label }: {
  items: readonly { value: string; title: string; icon: ReactNode; content: string }[];
  label: string;
}) {
  return (
    <AccordionPrimitive.Root className="accordion" type="single" collapsible defaultValue={items[0]?.value} aria-label={label}>
      {items.map(({ value, title, icon, content }) => (
        <AccordionPrimitive.Item className="accordion-item" key={value} value={value}>
          <AccordionPrimitive.Header>
            <AccordionPrimitive.Trigger className="accordion-trigger">
              {icon}
              <span>{title}</span>
              <ChevronDown className="accordion-chevron" aria-hidden="true" size={17}/>
            </AccordionPrimitive.Trigger>
          </AccordionPrimitive.Header>
          <AccordionPrimitive.Content className="accordion-content"><p>{content}</p></AccordionPrimitive.Content>
        </AccordionPrimitive.Item>
      ))}
    </AccordionPrimitive.Root>
  );
}
