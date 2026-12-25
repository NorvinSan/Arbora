"use client";

import { useState, type PointerEvent, type ReactNode } from "react";
import Image from "next/image";
import { FamilyScene, exampleFamily } from "@/components/family-scene";

/** Landing opening: `children` is the pitch; choosing a face changes the story told underneath. */
export function LivingFamily({ header, children }: { header: ReactNode; children: ReactNode }) {
  const [chosen, setChosen] = useState<string>();
  const selected = chosen ?? "amparo";
  const person = exampleFamily.find(({ id }) => id === selected)!;

  function lookAt(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--look-x", ((event.clientX - box.left) / box.width * 2 - 1).toFixed(3));
    event.currentTarget.style.setProperty("--look-y", ((event.clientY - box.top) / box.height * 2 - 1).toFixed(3));
  }

  return <>
    <section onPointerMove={lookAt} className="canopy canopy-growing pb-24 sm:pb-28">
      {header}
      <div className="page-shell grid max-w-7xl items-center gap-x-10 gap-y-10 pt-8 sm:pt-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:pt-2">
        <div className="min-w-0">{children}</div>
        <div className="w-full min-w-0 max-w-[37rem] justify-self-center">
          <FamilyScene selected={selected} onSelect={setChosen} toured={chosen !== undefined} />
          <p className="arrive mt-3 text-sm text-on-ink-muted [animation-delay:1800ms] max-lg:text-center">Una familia inventada, de ejemplo. Elige una cara para leer su historia.</p>
        </div>
      </div>
    </section>
    <section aria-label="Historia de la persona elegida" className="page-shell relative z-10 -mt-16 max-w-7xl sm:-mt-20">
      <div aria-live="polite" className="arrive rounded-3xl border bg-surface p-5 shadow-float [animation-delay:700ms] sm:p-8 lg:p-10">
        <div key={person.id} className="story-turn grid gap-x-10 gap-y-6 md:grid-cols-[minmax(0,1fr)_17rem] lg:grid-cols-[11rem_minmax(0,1fr)_19rem]">
          <span className="relative hidden aspect-square w-full self-start overflow-hidden rounded-2xl bg-tint lg:block">
            <Image src={`/landing/${person.id}.jpg`} alt="" fill sizes="176px" className="object-cover" />
          </span>
          <div className="min-w-0">
            <h2 className="font-heading text-3xl leading-tight font-medium tracking-tight sm:text-4xl">{person.fullName}</h2>
            <p className="mt-1 text-sm text-muted-foreground tabular-nums">{person.years}</p>
            <p className="mt-4 max-w-[58ch] font-heading text-xl leading-relaxed sm:text-[1.375rem]">{person.story}</p>
          </div>
          <ol className="space-y-3.5 border-t pt-5 md:border-t-0 md:border-l md:pt-1 md:pl-8">
            {person.moments.map(([date, text]) => <li key={date}>
              <span className="block font-heading text-base font-medium text-copper">{date}</span>
              <span className="block text-sm leading-relaxed text-muted-foreground">{text}</span>
            </li>)}
          </ol>
        </div>
      </div>
    </section>
  </>;
}
