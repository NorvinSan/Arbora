import Image from "next/image";
import { cn } from "cn";

/** Photo, or the person's initials on a tint. Decorative by default: a name is always next to it. */
export function PersonPortrait({ treeId, mediaId, name, className, sizes = "64px", alt = "" }: {
  treeId: string; mediaId?: string | null; name: string; className?: string; sizes?: string; alt?: string;
}) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => word.charAt(0).toLocaleUpperCase("es")).join("");
  return <span className={cn("@container relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-tint text-foreground", className)}>
    {mediaId ? <Image src={`/api/trees/${treeId}/media/${mediaId}`} alt={alt} fill unoptimized sizes={sizes} className="object-cover" />
      : <span aria-hidden="true" className="font-heading text-[length:max(0.75rem,36cqw)] leading-none font-medium">{initials}</span>}
  </span>;
}
