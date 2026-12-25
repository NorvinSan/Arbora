"use client";

import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";

export function PasswordInput(props: Omit<ComponentProps<typeof Input>, "type">) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return <span className="relative block">
    <Input {...props} type={visible ? "text" : "password"} autoCapitalize="none" spellCheck={false} className="pr-12" />
    <button type="button" aria-label="Mostrar contraseña" aria-pressed={visible} title={visible ? "Ocultar contraseña" : "Mostrar contraseña"} onClick={() => setVisible(!visible)}
      className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-lg text-muted-foreground -outline-offset-4 hover:text-foreground">
      <Icon aria-hidden="true" className="size-4.5" />
    </button>
  </span>;
}
