import { AppBar } from "@/components/app-bar";
import { requireSession } from "@/lib/session";

export default async function HomeLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { user } = await requireSession();
  return <>
    <AppBar user={user} />
    <main id="contenido" tabIndex={-1} className="page-shell py-8 outline-none sm:py-12">{children}</main>
  </>;
}
