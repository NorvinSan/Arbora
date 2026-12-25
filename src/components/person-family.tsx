"use client";

import { useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useWatch } from "react-hook-form";
import { Network, PenLine, Plus, Unlink } from "lucide-react";
import { cn } from "cn";
import { HistoricalDateField } from "@/components/historical-date-field";
import { dateInProse } from "@/components/person-facts";
import { focusSection, PersonMenu } from "@/components/person-menu";
import { PersonPortrait } from "@/components/person-portrait";
import { Button } from "@/components/ui/button";
import { Field, FormError } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import { useActionForm } from "@/hooks/use-action-form";
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard";
import { offline, type ActionResult } from "@/lib/action-result";
import { formatLongDate, historicalDateValue } from "@/lib/historical-date";
import { lifeYears, partnershipKindLabels, relationTypeLabels, type RelationType } from "@/lib/labels";
import { createParentChildAction, createPartnershipAction, deleteParentChildAction, deletePartnershipAction, updateParentChildAction, updatePartnershipAction } from "@/lib/relation-actions";
import { createParentChildSchema, updatePartnershipSchema } from "@/lib/tree-form-schemas";
import type { getFamilyRelations } from "@/lib/trees";

type Family = Awaited<ReturnType<typeof getFamilyRelations>>;
type Partner = Family["partners"][number];
type Relative = Family["parents"][number];
type ParentLink = { treeId: string; parentId: string; childId: string; relationType: RelationType };

/** "Matrimonio desde 1987", "Pareja, 1980 – 1992". */
function partnershipSummary(partner: Partner) {
  const kind = partnershipKindLabels[partner.kind];
  const start = { year: partner.startYear, month: partner.startMonth, day: partner.startDay, qualifier: partner.startQualifier };
  const end = { year: partner.endYear, month: partner.endMonth, day: partner.endDay, qualifier: partner.endQualifier };
  if (start.year !== null && end.year !== null) return `${kind}, ${formatLongDate(start.year, null, null, start.qualifier)} – ${formatLongDate(end.year, null, null, end.qualifier)}`;
  const clean = (date: typeof start) => dateInProse(date).replace(/^en /, "");
  return start.year !== null ? `${kind} desde ${clean(start)}` : end.year !== null ? `${kind} hasta ${clean(end)}` : kind;
}

export function PersonFamily({ treeId, person, family, canEdit, profileContext, treeQuery }: {
  treeId: string; person: { id: string; displayName: string }; family: Family; canEdit: boolean; profileContext: string;
  /** Rest of the way back to the tree: "&generations=4". */
  treeQuery: string;
}) {
  const { parents, partners, children } = family;
  const total = parents.length + partners.length + children.length;
  if (!total && !canEdit) return null;
  const treeUrl = (id: string) => `/dashboard/trees/${treeId}?person=${id}${treeQuery}`;
  const shared = { treeId, person, canEdit, profileContext, treeUrl };
  const parentRow = (relative: Relative, isParent: boolean) => <RelativeRow key={relative.id} {...shared} relative={relative}
    note={relative.relationType === "adoptive" ? "Vínculo adoptivo" : ""}
    link={{ treeId, parentId: isParent ? relative.id : person.id, childId: isParent ? person.id : relative.id, relationType: relative.relationType }} />;

  return <section id="familia" tabIndex={-1} aria-labelledby="familia-titulo" className="space-y-6 outline-none">
    <div className="flex items-center justify-between gap-3">
      <h2 id="familia-titulo" className="section-title">Familia</h2>
      {canEdit && <Button asChild variant="ghost" size="sm" className="-mr-3"><Link href={treeUrl(person.id)}><Plus aria-hidden="true" /> Agregar familiar</Link></Button>}
    </div>
    {total === 0 && <p className="text-sm text-muted-foreground">Todavía no tiene familiares enlazados. Agrega a su madre, su padre, su pareja o sus hijos desde el árbol.</p>}
    <Group title={parents.length === 1 ? "Madre o padre" : "Madres y padres"} show={parents.length}>{parents.map((relative) => parentRow(relative, true))}</Group>
    <Group title={partners.length === 1 ? "Pareja" : "Parejas"} show={partners.length}>{partners.map((partner) => <RelativeRow key={partner.partnershipId} {...shared} relative={partner} note={partnershipSummary(partner)} partner={partner} />)}</Group>
    <Group title="Hijas e hijos" show={children.length}>{children.map((relative) => parentRow(relative, false))}</Group>
    {parents.length + children.length > 0 && <p className="flex flex-wrap gap-x-5 text-sm">
      {parents.length > 0 && <Link className="text-link inline-flex min-h-11 items-center lg:min-h-8" href={`${treeUrl(person.id)}&mode=ancestors`}>Ver ascendientes</Link>}
      {children.length > 0 && <Link className="text-link inline-flex min-h-11 items-center lg:min-h-8" href={`${treeUrl(person.id)}&mode=descendants`}>Ver descendientes</Link>}
    </p>}
  </section>;
}

function Group({ title, show, children }: { title: string; show: number; children: ReactNode }) {
  if (!show) return null;
  return <div><h3 className="mb-1 text-sm text-muted-foreground">{title}</h3><ul className="sm:max-lg:grid sm:max-lg:grid-cols-2 sm:max-lg:gap-x-8">{children}</ul></div>;
}

function RelativeRow({ treeId, person, relative, note, canEdit, profileContext, treeUrl, link, partner }: {
  treeId: string; person: { id: string }; relative: Relative | Partner; note: string; canEdit: boolean; profileContext: string; treeUrl: (id: string) => string;
  link?: ParentLink; partner?: Partner;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [editing, setEditing] = useState(false);
  const years = lifeYears(relative);

  async function unlink() {
    setPending(true);
    const result: ActionResult<{ notes: string | null }> = await (link ? deleteParentChildAction(link) : deletePartnershipAction({ treeId, partnershipId: partner!.partnershipId })).catch(() => offline);
    setPending(false);
    if (!result.ok) return toast(result.message, { tone: "error" });
    const { notes } = result;
    focusSection("familia");
    toast(`Quitaste el vínculo con ${relative.displayName}.`, { action: { label: "Deshacer", onClick: async () => {
      const undone: ActionResult = await (link ? createParentChildAction({ ...link, notes }) : createPartnershipAction({
        treeId, personAId: person.id, personBId: partner!.id, kind: partner!.kind, ...partnershipDates(partner!), notes,
      })).catch(() => offline);
      toast(undone.ok ? "El vínculo está de vuelta." : undone.message, { tone: undone.ok ? "success" : "error" });
    } } });
  }

  return <li className={cn("flex items-center gap-1 transition-opacity", pending && "opacity-50")}>
    <Link href={`/dashboard/trees/${treeId}/people/${relative.id}${profileContext}`} className="group -mx-2 flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-muted">
      <PersonPortrait treeId={treeId} mediaId={relative.profileMediaId} name={relative.displayName} className="size-12" />
      <span className="min-w-0"><span className="line-clamp-2 leading-snug font-medium [overflow-wrap:anywhere]">{relative.displayName}</span>
        {[years, note].filter(Boolean).map((line) => <span key={line} className="block text-sm text-muted-foreground">{line}</span>)}</span>
    </Link>
    {canEdit && <PersonMenu label={`Opciones del vínculo con ${relative.displayName}`} disabled={pending} className="-mr-2" actions={[
      { label: "Cambiar vínculo", icon: <PenLine aria-hidden="true" />, onSelect: () => setEditing(true) },
      { label: "Ver en el árbol", icon: <Network aria-hidden="true" />, onSelect: () => router.push(treeUrl(relative.id)) },
      { label: "Quitar vínculo", icon: <Unlink aria-hidden="true" />, destructive: true, onSelect: () => void unlink() },
    ]} />}
    {editing && (link ? <ParentLinkForm link={link} name={relative.displayName} onClose={() => setEditing(false)} />
      : <PartnershipForm treeId={treeId} partner={partner!} onClose={() => setEditing(false)} />)}
  </li>;
}

function LinkModal({ name, formId, pending, dirty, onClose, children }: { name: string; formId: string; pending: boolean; dirty: boolean; onClose: () => void; children: ReactNode }) {
  const canClose = useUnsavedGuard(dirty);
  return <Modal open onOpenChange={onClose} busy={pending} onRequestClose={canClose} title="Cambiar vínculo" description={<span className="[overflow-wrap:anywhere]">Con {name}</span>} footer={<>
    <Button type="button" variant="outline" disabled={pending} onClick={() => { if (canClose()) onClose(); }}>Cancelar</Button>
    <Button type="submit" form={formId} disabled={pending}>{pending ? "Guardando…" : "Guardar"}</Button>
  </>}>{children}</Modal>;
}

function ParentLinkForm({ link, name, onClose }: { link: ParentLink; name: string; onClose: () => void }) {
  const formId = useId();
  const { form: { register, formState: { isDirty } }, submit, error, pending } = useActionForm({
    schema: createParentChildSchema, defaultValues: link, action: updateParentChildAction,
    onSuccess: () => { onClose(); toast("Vínculo actualizado."); },
  });
  return <LinkModal name={name} formId={formId} pending={pending} dirty={isDirty} onClose={onClose}>
    <form id={formId} noValidate onSubmit={submit} className="space-y-4">
      <FormError>{error}</FormError>
      <Field label="Tipo de vínculo">{(props) => <NativeSelect {...props} disabled={pending} {...register("relationType")}>
        {(["biological", "adoptive", "other"] as const).map((type) => <option key={type} value={type}>{relationTypeLabels[type]}</option>)}</NativeSelect>}</Field>
    </form>
  </LinkModal>;
}

function partnershipDates(partner: Partner) {
  return {
    startDate: historicalDateValue(partner.startYear, partner.startMonth, partner.startDay), startQualifier: partner.startQualifier ?? "exact",
    endDate: historicalDateValue(partner.endYear, partner.endMonth, partner.endDay), endQualifier: partner.endQualifier ?? "exact",
  } as const;
}

function PartnershipForm({ treeId, partner, onClose }: { treeId: string; partner: Partner; onClose: () => void }) {
  const formId = useId();
  const { form: { register, control, setValue, formState: { isDirty, isSubmitted } }, submit, error, pending, errors } = useActionForm({
    schema: updatePartnershipSchema, defaultValues: { treeId, partnershipId: partner.partnershipId, kind: partner.kind, ...partnershipDates(partner) },
    action: updatePartnershipAction, onSuccess: () => { onClose(); toast("Vínculo actualizado."); },
  });
  const [startDate, startQualifier, endDate, endQualifier] = useWatch({ control, name: ["startDate", "startQualifier", "endDate", "endQualifier"] });
  const options = { shouldDirty: true, shouldValidate: isSubmitted };
  return <LinkModal name={partner.displayName} formId={formId} pending={pending} dirty={isDirty} onClose={onClose}>
    <form id={formId} noValidate onSubmit={submit} className="space-y-5">
      <FormError>{error}</FormError>
      <Field label="Tipo de relación" error={errors.kind?.message}>{(props) => <NativeSelect {...props} disabled={pending} {...register("kind")}>
        {(["marriage", "union", "partnership"] as const).map((kind) => <option key={kind} value={kind}>{partnershipKindLabels[kind]}</option>)}</NativeSelect>}</Field>
      <HistoricalDateField legend="Desde" value={startDate} onChange={(value) => setValue("startDate", value, options)} qualifier={startQualifier} onQualifierChange={(value) => setValue("startQualifier", value, options)} error={errors.startDate?.message} disabled={pending} />
      <HistoricalDateField legend="Hasta" value={endDate} onChange={(value) => setValue("endDate", value, options)} qualifier={endQualifier} onQualifierChange={(value) => setValue("endQualifier", value, options)} error={errors.endDate?.message} disabled={pending} />
    </form>
  </LinkModal>;
}
