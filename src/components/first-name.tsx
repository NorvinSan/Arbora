"use client";

import { useEffect, useRef } from "react";
import { cn } from "cn";
import { prefersStillness } from "@/lib/motion";

const places = [
  { label: "Su madre", x: 110, y: 72, line: "M240 168 V120 Q240 72 192 72 H164", at: 900 },
  { label: "Su padre", x: 370, y: 72, line: "M240 168 V120 Q240 72 288 72 H316", at: 1050 },
  { label: "Su hija", x: 240, y: 366, line: "M240 252 V312", at: 1500 },
];

/** One name, and the places that open around it. Drawn from the start; it only grows for whoever scrolls down to it. */
export function FirstName({ className }: { className?: string }) {
  const drawing = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const element = drawing.current!;
    if (prefersStillness() || element.getBoundingClientRect().top < window.innerHeight) return;
    element.dataset.growth = "waiting";
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      element.dataset.growth = "started";
      observer.disconnect();
    }, { threshold: 0.6 });
    observer.observe(element);
    return () => { observer.disconnect(); delete element.dataset.growth; };
  }, []);

  const after = (ms: number) => ({ animationDelay: `${ms}ms` });
  return <svg ref={drawing} aria-hidden="true" viewBox="0 0 480 424" fill="none" className={cn("sprout h-auto overflow-visible", className)}>
    {places.map(({ label, x, y, line, at }) => <g key={label}>
      <path d={line} pathLength={1} strokeWidth="2" className="sprout-line stroke-edge-parent" style={after(at)} />
      <g className="sprout-place" style={after(at + 350)}>
        <circle cx={x} cy={y} r="52" strokeWidth="1.5" strokeDasharray="4 5" className="fill-surface stroke-border-strong" />
        <text x={x} y={y + 6} textAnchor="middle" className="fill-muted-foreground font-heading text-[17px]">{label}</text>
      </g>
    </g>)}
    <g className="sprout-place">
      <rect x="128" y="168" width="224" height="84" rx="22" className="fill-ink" />
      <text x="240" y="222" textAnchor="middle" className="sprout-name fill-on-ink font-heading text-[38px] font-medium" style={after(300)}>Amparo</text>
    </g>
  </svg>;
}
