"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Plus } from "lucide-react";
import { CreateTreeForm } from "@/components/create-tree-form";
import { TreeImport } from "@/components/tree-import";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard";

type Mode = "create" | "import";
const copy = {
  create: { title: "Nuevo árbol", description: "Ponle un nombre. Después agregarás a la primera persona." },
  import: { title: "Importar un árbol", description: "Crea un árbol a partir de un archivo GEDCOM. Antes de guardarlo verás qué contiene." },
};

/** Opens on the form itself; the other way of starting is one tap away. */
export function NewTreeDialog({ first = false }: { first?: boolean }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("create");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const focusRef = useRef<HTMLElement>(null);
  const mayDiscard = useUnsavedGuard(open && dirty && !busy);

  function start(next: Mode) {
    setMode(next); setDirty(false); setOpen(true);
  }
  function change(next: Mode) {
    if (!mayDiscard()) return;
    flushSync(() => { setMode(next); setDirty(false); });
    focusRef.current?.focus();
  }
  const shared = { focusRef, onBusyChange: setBusy, onDirtyChange: setDirty };

  return <>
    {first ? <div className="mt-8 flex flex-wrap gap-3">
      <Button type="button" aria-haspopup="dialog" size="lg" variant="on-ink" className="outline-on-ink" onClick={() => start("create")}>Crear mi primer árbol</Button>
      <Button type="button" aria-haspopup="dialog" size="lg" variant="ghost" className="border-on-ink/40 text-on-ink outline-on-ink hover:bg-ink-raised" onClick={() => start("import")}>Importar GEDCOM</Button>
    </div> : <Button type="button" aria-haspopup="dialog" onClick={() => start("create")}><Plus aria-hidden="true" /> Nuevo árbol</Button>}
    <Modal open={open} onOpenChange={setOpen} {...copy[mode]} busy={busy} onRequestClose={mayDiscard} initialFocusRef={focusRef}>
      {mode === "create" ? <CreateTreeForm {...shared} /> : <TreeImport {...shared} />}
      <p className="mt-5 border-t pt-4 text-sm text-muted-foreground">
        {mode === "create" ? "¿Tienes tu árbol en otro programa? " : "¿Prefieres empezar de cero? "}
        <button type="button" disabled={busy} onClick={() => change(mode === "create" ? "import" : "create")} className="text-link pointer-coarse:min-h-11 disabled:opacity-50">
          {mode === "create" ? "Impórtalo" : "Crea un árbol vacío"}
        </button>
      </p>
    </Modal>
  </>;
}
