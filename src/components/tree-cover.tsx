import Image from "next/image";
import { cn } from "cn";
import { PersonPortrait } from "@/components/person-portrait";
import type { TreeFace } from "@/lib/trees";

// The wall always fills its frame, whatever the number of photos.
const walls: Record<number, { grid: string; first?: string }> = {
  1: { grid: "grid-cols-1" },
  2: { grid: "grid-cols-2" },
  3: { grid: "grid-cols-3 grid-rows-2", first: "col-span-2 row-span-2" },
  4: { grid: "grid-cols-2 grid-rows-2" },
  5: { grid: "grid-cols-4 grid-rows-2", first: "col-span-2 row-span-2" },
  6: { grid: "grid-cols-3 grid-rows-2" },
};

/** A tree's cover is made of its own people: their photos, their initials until there are some, or places waiting for them. */
export function TreeCover({ treeId, faces, sizes, className }: { treeId: string; faces: TreeFace[]; sizes: string; className?: string }) {
  const photos = faces.filter(({ mediaId }) => mediaId);
  const frame = cn("overflow-hidden bg-tint", className);

  if (photos.length) {
    const wall = walls[photos.length];
    return <div aria-hidden="true" className={cn("grid gap-0.5", wall.grid, frame, "bg-background")}>
      {photos.map(({ mediaId }, index) => <span key={index} className={cn("relative block min-h-0 overflow-hidden bg-tint", index === 0 && wall.first)}>
        <Image src={`/api/trees/${treeId}/media/${mediaId}`} alt="" fill unoptimized sizes={sizes}
          className="object-cover transition-[scale] duration-500 ease-out group-hover:scale-[1.04]" />
      </span>)}
    </div>;
  }
  return <div aria-hidden="true" className={cn("@container grid place-items-center", frame)}>
    {faces.length ? <span className="flex -space-x-[5cqw]">
      {faces.slice(0, 5).map(({ name }, index) => <PersonPortrait key={index} treeId={treeId} name={name}
        className={cn("size-[21cqw] border-4 border-tint bg-surface transition-[translate] duration-500 ease-out group-hover:translate-y-0", faces.length > 1 && (index % 2 ? "translate-y-[4cqw]" : "-translate-y-[4cqw]"))} />)}
    </span> : <svg viewBox="0 0 200 150" fill="none" className="h-3/5 stroke-primary/60">
      <path d="M78 45H122M100 45V83" strokeWidth="1" />
      {[[56, 45], [144, 45], [100, 105]].map(([cx, cy]) => <circle key={cx} cx={cx} cy={cy} r="22" strokeWidth="1.25" strokeDasharray="3 4" />)}
    </svg>}
  </div>;
}
