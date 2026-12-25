"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { DropdownMenu } from "radix-ui";

const KEY = "arbora:theme"; // Read before paint by the script in app/layout.tsx.
export const themes = [
  { value: "system", label: "Sistema", icon: Monitor },
  { value: "light", label: "Claro", icon: Sun },
  { value: "dark", label: "Oscuro", icon: Moon },
];

function subscribe(listener: () => void) {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

export function chooseTheme(value: string) {
  if (value === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = value;
  try { if (value === "system") localStorage.removeItem(KEY); else localStorage.setItem(KEY, value); }
  catch { /* The choice still applies to this visit. */ }
}

export function useTheme() {
  return useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme ?? "system", () => "system");
}

export function ThemeSwitch() {
  const theme = useTheme();
  return <DropdownMenu.RadioGroup aria-label="Tema" value={theme} onValueChange={chooseTheme} className="grid grid-cols-3 gap-1 p-1">
    {themes.map(({ value, label, icon: Icon }) => <DropdownMenu.RadioItem key={value} value={value} onSelect={(event) => event.preventDefault()}
      className="flex min-h-14 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg text-xs font-medium text-muted-foreground outline-none data-highlighted:bg-muted data-[state=checked]:bg-tint data-[state=checked]:text-foreground">
      <Icon aria-hidden="true" className="size-4" />{label}
    </DropdownMenu.RadioItem>)}
  </DropdownMenu.RadioGroup>;
}
