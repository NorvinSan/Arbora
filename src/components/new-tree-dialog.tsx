"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { ArrowLeft, ArrowRight, FileUp, GitBranch, Plus, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { CreateTreeForm } from "@/components/create-tree-form";
import { TreeImport } from "@/components/tree-import";
import { Button } from "@/components/ui/button";

type Step = "choose" | "create" | "import";

export function NewTreeDialog({ first = false }: { first?: boolean }) {
  const [step, setStep] = useState<Step | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  const open = step !== null;
  const titleText = step === "import" ? "Importar GEDCOM" : step === "create" ? "Crear desde cero" : "Nuevo árbol";

  useEffect(() => {
    if (!step) return;
    const id = requestAnimationFrame(() => title.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [step]);

  function start(event: MouseEvent<HTMLButtonElement>, next: Step) {
    opener.current = event.currentTarget;
    setStep(next);
  }

  function setBusy(value: boolean) {
    busy.current = value;
    setSaving(value);
  }

  function close() {
    if (!busy.current) setStep(null);
  }

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) close(); }}>
      {first ? (
        <div className="flex w-full flex-col justify-center gap-2 sm:w-auto sm:flex-row">
          <Button aria-haspopup="dialog" type="button" size="lg" onClick={(event) => start(event, "create")}><Plus aria-hidden="true" /> Crear mi primer árbol</Button>
          <Button aria-haspopup="dialog" type="button" size="lg" variant="outline" onClick={(event) => start(event, "import")}><FileUp aria-hidden="true" /> Importar GEDCOM</Button>
        </div>
      ) : (
        <Button aria-haspopup="dialog" type="button" size="lg" onClick={(event) => start(event, "choose")}><Plus aria-hidden="true" /> Nuevo árbol</Button>
      )}
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[#0b2520]/55" />
        <Dialog.Content
          className="fixed inset-x-3 top-1/2 z-50 mx-auto max-h-[calc(100dvh-1.5rem)] max-w-lg -translate-y-1/2 overflow-y-auto overscroll-contain rounded-3xl border border-[#d5e2d9] bg-[#f7f8f3] p-4 text-[#103e35] shadow-2xl sm:p-6"
          onOpenAutoFocus={(event) => { event.preventDefault(); title.current?.focus(); }}
          onCloseAutoFocus={(event) => { event.preventDefault(); opener.current?.focus(); }}
          onInteractOutside={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => { if (busy.current) event.preventDefault(); }}>
          <div className="flex min-w-0 items-center justify-between gap-3">
            <Dialog.Title ref={title} tabIndex={-1} className="font-heading text-2xl leading-tight tracking-tight outline-none">{titleText}</Dialog.Title>
            <Dialog.Close asChild><Button type="button" variant="ghost" size="icon-lg" className="size-11" aria-label="Cerrar" disabled={saving}><X aria-hidden="true" className="size-5" /></Button></Dialog.Close>
          </div>
          <Dialog.Description className={step === "choose" ? "mt-2 text-sm text-[#52685f]" : "sr-only"}>
            {step === "choose" ? "Elige cómo quieres empezar." : step === "create" ? "Crea un árbol con un nombre y una descripción opcional." : "Revisa tu archivo GEDCOM antes de crear un árbol."}
          </Dialog.Description>
          {step === "choose" && (
            <div className="mt-5 grid gap-2">
              <button type="button" onClick={() => setStep("create")} className="group flex w-full items-center gap-3 rounded-2xl border border-[#d5e2d9] bg-white p-4 text-left hover:border-[#83b4a2] focus-visible:ring-2 focus-visible:ring-[#103e35] focus-visible:ring-offset-2">
                <GitBranch aria-hidden="true" className="size-5 shrink-0" /><span className="min-w-0 flex-1"><strong className="block">Crear desde cero</strong><span className="block text-sm text-[#52685f]">Ponle un nombre a un árbol nuevo.</span></span><ArrowRight aria-hidden="true" className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
              </button>
              <button type="button" onClick={() => setStep("import")} className="group flex w-full items-center gap-3 rounded-2xl border border-[#d5e2d9] bg-white p-4 text-left hover:border-[#83b4a2] focus-visible:ring-2 focus-visible:ring-[#103e35] focus-visible:ring-offset-2">
                <FileUp aria-hidden="true" className="size-5 shrink-0" /><span className="min-w-0 flex-1"><strong className="block">Importar GEDCOM</strong><span className="block text-sm text-[#52685f]">Trae un árbol que ya tienes en un archivo .ged.</span></span><ArrowRight aria-hidden="true" className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          )}
          {(step === "create" || step === "import") && (
            <div className="mt-4 space-y-3">
              {!first && <Button type="button" variant="ghost" disabled={saving} onClick={() => setStep("choose")} className="min-h-11 px-2"><ArrowLeft aria-hidden="true" /> Volver a las opciones</Button>}
              {step === "create" ? <CreateTreeForm onBusyChange={setBusy} /> : <TreeImport onBusyChange={setBusy} />}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
