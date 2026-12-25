import type { Metadata } from "next";
import { PageHeader } from "@/components/page-parts";
import { PageTransition } from "@/components/page-transition";
import { SettingsRow } from "@/components/settings-row";
import { TreeExport } from "@/components/tree-export";
import { DeleteTree, TreeDetailsForm } from "@/components/tree-settings";
import { plural } from "@/lib/plural";
import { requireTree } from "@/lib/tree-access";
import { getTreeContents } from "@/lib/tree-contents";

export const metadata: Metadata = { title: "Ajustes" };

export default async function TreeSettingsPage({ params }: { params: Promise<{ treeId: string }> }) {
  const { tree, isOwner, canEdit } = await requireTree((await params).treeId);
  const contents = canEdit ? await getTreeContents(tree.id) : null;

  return <PageTransition><div className="page-shell max-w-4xl py-8 sm:py-12">
    <PageHeader title="Ajustes del árbol" description={contents ? undefined : "Puedes ver este árbol, pero no cambiarlo."} />
    <div className="mt-6 divide-y">
      {contents ? <>
        <SettingsRow title="Nombre y descripción" description="Así aparece en Mis árboles.">
          <TreeDetailsForm treeId={tree.id} name={tree.name} description={tree.description ?? ""} />
        </SettingsRow>
        <SettingsRow title="Llevarte una copia" description="Un archivo GEDCOM 7.0, que abren otros programas de genealogía.">
          <div className="space-y-4 text-sm leading-relaxed">
            <p>Incluye {contents.people === 1 ? "la única persona del árbol" : `las ${plural(contents.people, "persona", "personas")} del árbol`}, con sus fechas, parentescos, parejas y momentos. <strong className="font-semibold">No incluye fotos, documentos ni historias completas</strong>, y otros programas pueden interpretar algunos datos de otra manera.</p>
            <p className="text-muted-foreground">El archivo contiene información privada de tu familia: guárdalo y compártelo con cuidado.</p>
            <TreeExport treeId={tree.id} />
          </div>
        </SettingsRow>
        {isOwner && <SettingsRow title="Eliminar el árbol" description="Borra el árbol y todo lo que contiene.">
          <DeleteTree treeId={tree.id} name={tree.name} contents={contents} />
        </SettingsRow>}
      </> : <>
        <SettingsRow title="Nombre"><p className="[overflow-wrap:anywhere]">{tree.name}</p></SettingsRow>
        <SettingsRow title="Descripción"><p className="leading-relaxed [overflow-wrap:anywhere] whitespace-pre-line">{tree.description || <span className="text-muted-foreground">Sin descripción.</span>}</p></SettingsRow>
        <SettingsRow title="Tu acceso"><p className="leading-relaxed">Solo lectura. Para cambiar algo, pídeselo a quien creó el árbol.</p></SettingsRow>
      </>}
    </div>
  </div></PageTransition>;
}
