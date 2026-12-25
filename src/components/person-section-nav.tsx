"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { cn } from "cn";
import { prefersStillness } from "@/lib/motion";

/** Links to the sections of the biography; marks the one being read. */
export function PersonSectionNav({ sections }: { sections: { id: string; label: string }[] }) {
  const [active, setActive] = useState(sections[0]?.id);
  const pinned = useRef(0);
  const list = useRef<HTMLUListElement>(null);
  const key = sections.map(({ id }) => id).join();

  useEffect(() => {
    const ids = key.split(",");
    let frame = 0;
    const read = () => {
      frame = 0;
      // A short last section never reaches the top, so a click is trusted until the reader scrolls again.
      if (performance.now() < pinned.current) return;
      // The reading line sits high on the screen and slides down over the last screenful, so the final sections get their turn.
      const height = window.innerHeight;
      const left = document.documentElement.scrollHeight - height - window.scrollY;
      const line = height * (0.35 + 0.65 * Math.max(0, 1 - left / height) ** 2);
      setActive(ids.filter((id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < line).at(-1) ?? ids[0]);
    };
    const onScroll = () => { frame ||= requestAnimationFrame(read); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
  }, [key]);

  useEffect(() => { // Keep the marked link in view when the row scrolls sideways.
    const link = list.current?.querySelector<HTMLElement>("[aria-current]");
    if (link && list.current) list.current.scrollTo({ left: link.offsetLeft - 48 });
  }, [active]);

  function go(event: MouseEvent, id: string) {
    const section = document.getElementById(id);
    if (!section || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    pinned.current = event.timeStamp + 1200;
    setActive(id);
    window.history.replaceState(null, "", `#${id}`);
    section.scrollIntoView({ behavior: prefersStillness() ? "auto" : "smooth" });
    section.focus({ preventScroll: true });
  }

  return <nav aria-label="Secciones de la biografía" className="sticky top-(--bar) z-30 -mx-4 border-b bg-background sm:-mx-6 lg:mx-0">
    <ul ref={list} className="relative flex gap-6 overflow-x-auto px-4 [scrollbar-width:none] sm:px-6 lg:px-0">
      {sections.map(({ id, label }) => <li key={id}><a href={`#${id}`} onClick={(event) => go(event, id)} aria-current={active === id ? "location" : undefined}
        className={cn("flex h-12 items-center border-b-2 border-transparent text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors outline-offset-[-2px] hover:text-foreground",
          active === id && "border-primary text-foreground")}>{label}</a></li>)}
    </ul>
  </nav>;
}
