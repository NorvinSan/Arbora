// Shown for areas without their own skeleton; the bar's height is reserved so nothing jumps.
export default function DashboardLoading() {
  return <div role="status" className="min-h-dvh">
    <div aria-hidden="true" className="h-(--bar) border-b bg-surface" />
    <p className="page-shell py-12 text-sm text-muted-foreground">Cargando…</p>
  </div>;
}
