import { requireSession } from "@/lib/session";

export const dynamic = "force-dynamic";

// Each area renders its own <AppBar>, so the bar can carry the tree's sections.
export default async function DashboardLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await requireSession();
  return children;
}
