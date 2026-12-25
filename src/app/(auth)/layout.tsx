import Link from "next/link";
import { Brand } from "@/components/brand";
import { FamilyScene } from "@/components/family-scene";

export const dynamic = "force-dynamic";

export default function AuthLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
    <div className="flex flex-col px-4 py-4 sm:px-8 lg:px-12">
      <Brand href="/" label="Arbora, inicio" className="w-fit" />
      <main className="flex flex-1 items-center justify-center py-10 max-sm:items-start">{children}</main>
      <Link href="/privacy" className="inline-flex min-h-11 w-fit items-center text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">Política de privacidad</Link>
    </div>
    <aside aria-label="Ejemplo" className="canopy m-3 hidden items-center justify-center rounded-3xl p-12 lg:flex">
      <FamilyScene className="max-w-xl" />
      <p className="absolute bottom-6 left-8 text-sm text-on-ink-muted">Familia de ejemplo</p>
    </aside>
  </div>;
}
