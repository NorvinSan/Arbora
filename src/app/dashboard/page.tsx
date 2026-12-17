import Link from "next/link";
import { ArrowRight, GitBranch, Leaf } from "lucide-react";
import { NewTreeDialog } from "@/components/new-tree-dialog";
import { buttonVariants } from "@/components/ui/button";
import { requireSession } from "@/lib/session";
import { getAccessibleTrees } from "@/lib/trees";
import { cn } from "@/lib/utils";

export default async function DashboardPage() {
  const { user } = await requireSession();
  const trees = await getAccessibleTrees(user.id);
  const empty = trees.length === 0;

  return (
    <section aria-labelledby="trees-title" className="space-y-6 sm:space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-x-5 gap-y-4">
        <div className="min-w-0">
          <p className="eyebrow mb-2 inline-flex items-center gap-2"><Leaf aria-hidden="true" className="size-4" /> Tu espacio familiar</p>
          <h1 id="trees-title" className="page-title">Mis árboles</h1>
          {!empty && <p className="mt-2 text-sm font-medium text-[#52685f]">{trees.length} {trees.length === 1 ? "árbol disponible" : "árboles disponibles"}</p>}
        </div>
        {!empty && <NewTreeDialog />}
      </header>
      {empty ? (
        <div className="soft-panel mx-auto flex max-w-2xl flex-col items-center gap-4 border-dashed p-7 text-center sm:p-12">
          <span className="grid size-14 place-items-center rounded-2xl bg-[#e2efe6] text-[#20513f]"><GitBranch aria-hidden="true" className="size-7" /></span>
          <h2 className="section-title">Tu historia empieza aquí</h2>
          <p className="max-w-md text-[#52685f]">Solo necesitas un nombre para empezar. Si ya tienes un árbol en otro programa, puedes importar su archivo GEDCOM.</p>
          <NewTreeDialog first />
        </div>
      ) : (
        <ul className={cn("grid gap-4", trees.length > 1 && "sm:grid-cols-2 xl:grid-cols-3")}>
          {trees.map((tree) => (
            <li key={tree.id} className="soft-panel flex min-w-0 flex-col items-start gap-5 p-5 [overflow-wrap:anywhere] sm:p-7">
              <div className="flex w-full flex-wrap items-center justify-between gap-3">
                <span className="grid size-12 place-items-center rounded-2xl bg-[#e2efe6] text-[#20513f]"><GitBranch aria-hidden="true" className="size-6" /></span>
                <span className="rounded-full bg-[#edf3ec] px-3 py-1 text-sm font-medium text-[#315846]">
                  {tree.ownerId === user.id ? "Propietario" : tree.collaboratorRole === "editor" ? "Editor" : "Lector"}
                </span>
              </div>
              <div className="w-full">
                <h2 className="font-heading text-2xl leading-tight tracking-tight text-[#103e35]">{tree.name}</h2>
                <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-[#52685f]">{tree.description || "Un lugar para las historias de tu familia."}</p>
              </div>
              <Link href={`/dashboard/trees/${tree.id}`} aria-label={`Abrir árbol: ${tree.name}`}
                className={cn(buttonVariants({ size: "lg" }), "mt-auto w-full justify-between bg-[#103e35] hover:bg-[#1a5144] sm:w-auto")}>
                Abrir árbol <ArrowRight aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
