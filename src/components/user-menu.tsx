"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LayoutGrid, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { ThemeSwitch } from "@/components/theme-switch";
import { toast } from "@/components/ui/toast";
import { signOutAction } from "@/lib/auth-actions";

const item = "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm font-medium outline-none data-highlighted:bg-muted data-disabled:opacity-50 [&_svg]:size-4 [&_svg]:text-muted-foreground";

export function UserMenu({ name, email }: { name: string; email: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function signOut() {
    startTransition(async () => {
      const result = await signOutAction().catch(() => ({ ok: false as const, message: "No se pudo conectar con el servidor." }));
      if (!result.ok) return toast(result.message, { tone: "error" });
      router.replace("/login");
      router.refresh();
    });
  }

  return <DropdownMenu.Root>
    <DropdownMenu.Trigger aria-label={`Tu cuenta: ${name}`} className="grid size-11 place-items-center rounded-full">
      <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-tint text-sm font-semibold">{name.trim().charAt(0).toLocaleUpperCase("es") || "A"}</span>
    </DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Content align="end" sideOffset={6} className="z-50 w-64 rounded-2xl border bg-surface p-1.5 text-foreground shadow-float data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95">
        <DropdownMenu.Label className="px-3 pt-2 pb-3"><span className="block truncate text-sm font-semibold">{name}</span><span className="block truncate text-sm text-muted-foreground">{email}</span></DropdownMenu.Label>
        <DropdownMenu.Item asChild className={item}><Link href="/dashboard"><LayoutGrid aria-hidden="true" /> Mis árboles</Link></DropdownMenu.Item>
        <DropdownMenu.Item asChild className={item}><Link href="/dashboard/profile"><UserRound aria-hidden="true" /> Mi perfil</Link></DropdownMenu.Item>
        <DropdownMenu.Item asChild className={item}><Link href="/privacy"><ShieldCheck aria-hidden="true" /> Privacidad</Link></DropdownMenu.Item>
        <DropdownMenu.Separator className="my-1.5 h-px bg-border" />
        <ThemeSwitch />
        <DropdownMenu.Separator className="my-1.5 h-px bg-border" />
        <DropdownMenu.Item className={item} disabled={pending} onSelect={signOut}><LogOut aria-hidden="true" /> {pending ? "Saliendo…" : "Salir"}</DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>;
}
