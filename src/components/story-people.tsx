import Link from "next/link";
import { PersonPortrait } from "@/components/person-portrait";

type Participant = { id: string; displayName: string; profileMediaId?: string | null };

/** Overlapping faces and a short list of names. */
export function StoryFaces({ treeId, people }: { treeId: string; people: Participant[] }) {
  if (!people.length) return null;
  const names = people.slice(0, people.length > 3 ? 2 : 3).map((person) => person.displayName);
  if (people.length > 3) names.push(`${people.length - 2} personas más`);
  return <div className="flex min-w-0 items-center gap-3">
    <span className="flex shrink-0 -space-x-2">{people.slice(0, 4).map((person) =>
      <PersonPortrait key={person.id} treeId={treeId} mediaId={person.profileMediaId} name={person.displayName} className="size-9 ring-2 ring-background" />)}</span>
    <span className="line-clamp-2 min-w-0 text-sm text-muted-foreground [overflow-wrap:anywhere]">{new Intl.ListFormat("es").format(names)}</span>
  </div>;
}

/** The people in a story, each one a way to their profile. */
export function StoryPeople({ treeId, people }: { treeId: string; people: Participant[] }) {
  if (!people.length) return null;
  return <ul aria-label="Personas de esta historia" className="flex flex-wrap gap-2">
    {people.map((person) => <li key={person.id} className="min-w-0 max-w-full">
      <Link href={`/dashboard/trees/${treeId}/people/${person.id}`} className="flex min-h-11 items-center gap-2 rounded-full border bg-surface py-1 pr-4 pl-1 text-sm font-medium transition-colors hover:border-border-strong hover:bg-muted">
        <PersonPortrait treeId={treeId} mediaId={person.profileMediaId} name={person.displayName} className="size-9" /><span className="truncate">{person.displayName}</span>
      </Link>
    </li>)}
  </ul>;
}
