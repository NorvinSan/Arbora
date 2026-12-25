"use client"

import { useState, type ReactNode } from "react"
import { AlertDialog } from "radix-ui"
import { Button } from "@/components/ui/button"
import { Field, FormError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"

const plain = (text: string) => text.normalize("NFC").replace(/\s+/g, " ").trim().toLocaleLowerCase("es")

/** Confirms an irreversible action, naming the thing and its consequences. `confirmText` must be typed first, for the biggest losses. */
export function ConfirmDialog({ trigger, title, description, confirmLabel = "Eliminar", pendingLabel = "Eliminando…", confirmText, action, onSuccess }: {
  trigger: ReactNode; title: ReactNode; description: ReactNode; confirmLabel?: string; pendingLabel?: string; confirmText?: string
  action: () => Promise<{ ok: true } | { ok: false; message: string }>; onSuccess?: () => void
}) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  const [typed, setTyped] = useState("")
  const blocked = pending || (confirmText !== undefined && plain(typed) !== plain(confirmText))

  async function confirm() {
    if (blocked) return
    setPending(true); setError("")
    try {
      const result = await action()
      if (!result.ok) return setError(result.message)
      setOpen(false)
      onSuccess?.()
    } catch { setError("No se pudo conectar con el servidor. Inténtalo de nuevo.") }
    finally { setPending(false) }
  }

  return (
    <AlertDialog.Root open={open} onOpenChange={(next) => { if (!pending) { setOpen(next); setError(""); setTyped("") } }}>
      <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-[60] bg-overlay data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <AlertDialog.Content className="fixed inset-x-4 top-1/2 z-[60] mx-auto max-w-md -translate-y-1/2 space-y-4 rounded-3xl border bg-surface p-6 shadow-float duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=closed]:duration-150">
          <AlertDialog.Title className="font-heading text-2xl leading-tight font-medium tracking-tight">{title}</AlertDialog.Title>
          <AlertDialog.Description asChild><div className="text-sm leading-relaxed text-muted-foreground">{description}</div></AlertDialog.Description>
          {confirmText !== undefined && <Field label={<span className="leading-snug font-normal [overflow-wrap:anywhere]">Para confirmar, escribe <strong className="font-semibold">{confirmText}</strong></span>}>{(field) =>
            <Input {...field} value={typed} autoComplete="off" autoCapitalize="none" spellCheck={false} disabled={pending} onChange={(event) => setTyped(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void confirm() } }} />}</Field>}
          <FormError>{error}</FormError>
          <div className="flex flex-wrap justify-end gap-2">
            <AlertDialog.Cancel asChild><Button type="button" variant="outline" disabled={pending}>Cancelar</Button></AlertDialog.Cancel>
            <Button type="button" variant="destructive" disabled={blocked} onClick={() => void confirm()}>{pending ? pendingLabel : confirmLabel}</Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
