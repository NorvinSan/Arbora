import type { Metadata } from "next";
import Link from "next/link";
import { NewTreeDialog } from "@/components/new-tree-dialog";
import { PageHeader } from "@/components/page-parts";
import { PageTransition } from "@/components/page-transition";
import { TreeCover } from "@/components/tree-cover";
import { cn } from "@/lib/utils";
import { requireSession } from "@/lib/session";
import { getAccessibleTrees } from "@/lib/trees";

export const metadata: Metadata = { title: "Mis árboles" };

const relatives = [
  { label: "Tu abuela", place: "col-start-1 row-start-1" }, { label: "Tu abuelo", place: "col-start-3 row-start-1" },
  { label: "Tu madre", place: "col-start-2 row-start-2" }, { label: "Tu padre", place: "col-start-4 row-start-2" },
];

function FirstTree({ userName }: { userName: string }) {
  return <section className="canopy rounded-3xl px-5 py-10 sm:px-12 sm:py-16">
    <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
      <div>
        <h1 className="page-title">Tu historia empieza aquí</h1>
        <p className="mt-4 max-w-[44ch] text-lg leading-relaxed text-on-ink-muted">Basta un nombre: el tuyo o el de alguien a quien quieras recordar. El resto de la familia irá llegando.</p>
        <NewTreeDialog first />
      </div>
      <div aria-hidden="true" className="relative mx-auto grid w-full max-w-sm grid-cols-4 grid-rows-3 gap-y-5 text-center">
        <svg viewBox="0 0 400 330" preserveAspectRatio="none" fill="none" className="absolute inset-0 size-full stroke-on-ink [stroke-opacity:0.35]">
          <path vectorEffect="non-scaling-stroke" d="M50 40H250M150 40V150H350M250 150V270" strokeDasharray="4 5" />
        </svg>
        {relatives.map(({ label, place }) => <span key={label} className={cn("relative flex flex-col items-center gap-1.5", place)}>
          <span className="size-16 rounded-full border border-dashed border-on-ink/60 bg-ink-raised" />
          <span className="text-xs whitespace-nowrap text-on-ink-muted">{label}</span>
        </span>)}
        <span className="relative col-start-3 row-start-3 flex flex-col items-center gap-1.5">
          <span className="grid size-18 place-items-center rounded-full bg-on-ink font-heading text-3xl font-medium text-ink">{userName.trim().charAt(0).toLocaleUpperCase("es")}</span>
          <span className="text-sm font-medium">Tú</span>
        </span>
      </div>
    </div>
  </section>;
}

export default async function DashboardPage() {
  const { user } = await requireSession();
  const trees = await getAccessibleTrees(user.id);
  if (!trees.length) return <FirstTree userName={user.name} />;
  const single = trees.length === 1;

  return <PageTransition><div className="space-y-8 sm:space-y-10">
    <PageHeader title="Mis árboles" action={<NewTreeDialog />} />
    <ul className={cn("grid gap-x-6 gap-y-10", !single && "sm:grid-cols-2", trees.length > 2 && "lg:grid-cols-3")}>
      {trees.map((tree) => {
        const role = tree.ownerId === user.id ? "" : tree.collaboratorRole === "editor" ? "Puedes editarlo" : "Solo lectura";
        const shape = tree.faces.some(({ mediaId }) => mediaId) ? "aspect-[4/3]" : "aspect-[2/1] sm:aspect-[4/3]";
        return <li key={tree.id} className={cn("group relative min-w-0 rounded-2xl has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-4 has-[a:focus-visible]:outline-ring",
          single && "grid items-center gap-x-10 gap-y-5 lg:grid-cols-[minmax(0,8fr)_minmax(0,5fr)]")}>
          <TreeCover treeId={tree.id} faces={tree.faces} sizes={single ? "(min-width: 1024px) 420px, 60vw" : "(min-width: 640px) 200px, 60vw"}
            className={cn("w-full rounded-2xl", shape, single && "sm:aspect-[16/10] lg:rounded-3xl")} />
          <div className={cn("min-w-0 [overflow-wrap:anywhere]", !single && "mt-4")}>
            <h2 className={cn("font-heading leading-tight font-medium tracking-tight", single ? "text-3xl sm:text-4xl" : "line-clamp-2 text-2xl")}>
              <Link href={`/dashboard/trees/${tree.id}`} className="outline-none after:absolute after:inset-0 after:rounded-2xl group-hover:underline group-hover:decoration-primary/40 group-hover:underline-offset-4">{tree.name}</Link>
            </h2>
            <p className="mt-1.5 text-sm font-medium text-muted-foreground">
              {tree.personCount === 0 ? "Todavía sin personas" : tree.personCount === 1 ? "1 persona" : `${tree.personCount.toLocaleString("es")} personas`}{role && ` · ${role}`}
            </p>
            {tree.description && <p className={cn("mt-2 text-muted-foreground", single ? "line-clamp-5 max-w-prose leading-relaxed" : "line-clamp-2 text-sm leading-relaxed")}>{tree.description}</p>}
          </div>
        </li>;
      })}
    </ul>
  </div></PageTransition>;
}
