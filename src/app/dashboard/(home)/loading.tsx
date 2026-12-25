export default function HomeLoading() {
  return <div role="status">
    <span className="sr-only">Cargando…</span>
    <div aria-hidden="true" className="animate-pulse space-y-10">
      <div className="h-12 w-60 rounded-lg bg-muted" />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((key) => <div key={key} className="space-y-4"><div className="aspect-[4/3] rounded-2xl bg-muted" /><div className="h-6 w-2/3 rounded-lg bg-muted" /></div>)}
      </div>
    </div>
  </div>;
}
