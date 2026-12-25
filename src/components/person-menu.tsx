"use client";

import { useRef, type ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { cn } from "cn";
import { Button } from "@/components/ui/button";

export type MenuAction = { label: string; icon: ReactNode; onSelect: () => void; destructive?: boolean };

/** A change can take its own button away (deleting, or filling an empty section): leave keyboard users at the section it belonged to. */
export function focusSection(id: string) {
  // The refreshed page may arrive a moment after the dialog closes, so look more than once.
  for (const delay of [400, 1000, 2000]) setTimeout(() => {
    if (!document.activeElement || document.activeElement === document.body) document.getElementById(id)?.focus({ preventScroll: true });
  }, delay);
}

/** The "…" menu of one item. Actions run once the menu has closed, so a dialog they open can return focus here. */
export function PersonMenu({ label, actions, disabled, className }: { label: string; actions: MenuAction[]; disabled?: boolean; className?: string }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const chosen = useRef<(() => void) | null>(null);
  return <DropdownMenu.Root>
    <DropdownMenu.Trigger asChild><Button ref={trigger} type="button" variant="ghost" size="icon-sm" aria-label={label} disabled={disabled} className={cn("text-muted-foreground", className)}><MoreHorizontal aria-hidden="true" /></Button></DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Content align="end" sideOffset={4} onCloseAutoFocus={(event) => {
        event.preventDefault();
        trigger.current?.focus();
        const action = chosen.current;
        chosen.current = null;
        action?.();
      }} className="z-50 min-w-56 rounded-2xl border bg-surface p-1.5 text-foreground shadow-float data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95">
        {actions.map((action) => <DropdownMenu.Item key={action.label} onSelect={() => { chosen.current = action.onSelect; }}
          className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm font-medium outline-none data-highlighted:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground",
            action.destructive && "text-destructive data-highlighted:bg-destructive-tint [&_svg]:text-destructive")}>{action.icon}{action.label}</DropdownMenu.Item>)}
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>;
}
