/** Same outline as the page, so nothing jumps when the person arrives. */
export default function PersonLoading() {
  return <div role="status">
    <span className="sr-only">Abriendo su página…</span>
    <div aria-hidden="true">
      <div className="relative">
        <div className="canopy absolute inset-x-0 top-0 bottom-0 lg:bottom-20" />
        <div className="page-shell relative grid lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-x-16">
          <div className="flex animate-pulse flex-col pt-14 pb-8 sm:pt-16 lg:min-h-[27rem] lg:justify-end lg:pb-32">
            <span className="mt-4 size-32 rounded-2xl bg-on-ink/15 lg:hidden" />
            <span className="mt-6 h-12 w-3/4 rounded-xl bg-on-ink/15 sm:h-16" />
            <span className="mt-5 h-5 w-48 rounded-lg bg-on-ink/15" />
            <span className="mt-7 h-12 w-44 rounded-lg bg-on-ink/15" />
          </div>
          <span className="mt-14 rounded-3xl bg-tint max-lg:hidden" />
        </div>
      </div>
      <div className="page-shell animate-pulse space-y-4 pt-10 lg:pr-[25rem]">
        {["w-full", "w-11/12", "w-full", "w-2/3"].map((width, index) => <div key={index} className={`h-5 rounded-lg bg-muted ${width}`} />)}
      </div>
    </div>
  </div>;
}
