const bar = "rounded-md bg-muted";

export default function StoriesLoading() {
  return <div role="status" className="page-shell py-8 sm:py-12">
    <span className="sr-only">Cargando historias…</span>
    <div aria-hidden="true" className="animate-pulse">
      <div className={`${bar} h-11 w-56 max-w-full`} />
      <div className="mt-12 max-w-2xl space-y-4">
        <div className={`${bar} h-8 w-3/4`} />
        <div className={`${bar} h-5`} /><div className={`${bar} h-5`} /><div className={`${bar} h-5 w-2/3`} />
      </div>
    </div>
  </div>;
}
