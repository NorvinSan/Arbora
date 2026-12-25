import { EventForm, type Moment } from "@/components/event-form";
import { eventLabels } from "@/lib/event-form-schemas";
import { foldText } from "@/lib/fold-text";
import { formatLongDate } from "@/lib/historical-date";

export function PersonTimeline({ treeId, personId, events, canEdit }: { treeId: string; personId: string; events: Moment[]; canEdit: boolean }) {
  const taken = events.map(({ type }) => type).filter((type) => type === "birth" || type === "death");
  return <ol>{events.map((event) => {
    const label = eventLabels[event.type];
    // "Matrimonio con Marcos / Matrimonio" says it twice, and "Otro" says nothing.
    const details = [event.type !== "other" && !foldText(event.title).includes(foldText(label)) && label, event.place].filter(Boolean).join(" · ");
    return <li key={event.id} className="group relative pb-9 pl-7 before:absolute before:top-3 before:bottom-[-0.75rem] before:left-[0.28125rem] before:w-px before:bg-border-strong/40 last:pb-0 last:before:hidden sm:grid sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:gap-x-14 sm:pl-0 sm:before:left-[10.21875rem]">
      <span aria-hidden="true" className="absolute top-2 left-0 size-2.5 rounded-full bg-copper ring-4 ring-background sm:left-[9.9375rem]" />
      <p className="font-heading text-lg leading-snug text-balance text-copper first-letter:uppercase sm:pt-px sm:text-right">{formatLongDate(event.year, event.month, event.day, event.qualifier)}</p>
      <div className="flex min-w-0 items-start gap-2 max-sm:mt-0.5">
        <div className="min-w-0 flex-1">
          <h3 className="font-heading text-xl leading-snug font-medium tracking-tight [overflow-wrap:anywhere]">{event.title}</h3>
          {details && <p className="mt-0.5 text-sm text-muted-foreground [overflow-wrap:anywhere]">{details}</p>}
          {event.description && <p className="mt-2 max-w-[60ch] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{event.description}</p>}
        </div>
        {canEdit && <div className="-mt-1.5 max-sm:-mt-8"><EventForm treeId={treeId} personId={personId} event={event} taken={taken} /></div>}
      </div>
    </li>;
  })}</ol>;
}
